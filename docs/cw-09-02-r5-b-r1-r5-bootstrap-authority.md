# CW-09-02-R5-B-R1-R5 Bootstrap Authority 威胁模型与设计（第六轮修订）

状态：第六轮设计评审稿。本文只修订威胁模型与安全设计，**不是实现授权，不是验收，不是已经实现，也不是已经验证**。设计尚未获批，尚未授权实现。第五轮独立审查结论为 **NOT APPROVED**。不得将第五轮已有的部分通过项描述为整体设计已获批准，也不得将本轮文档提交等同于实现授权。

**最终状态：SIXTH-ROUND DESIGN REVISION SUBMITTED — PENDING INDEPENDENT REVIEW。**

设计审查未通过前，不得开始实现。独立设计复审明确 APPROVED 之前，不得新增或修改测试，不得修改运行时、构建、导出或 Schema，不得提交、推送或合并，不得开始实现。本文不批准 CW-09-01 + CW-09-02 整体验收，不批准 PR 合并，不批准生产切流，也不启动 CW-09-03。完成本任务、完成本文档或通过作者自检，都不代表设计自动获批。必须等待独立第六轮设计复审明确 APPROVED，才能获得开始实现的授权。本文不得被标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。

撰写时间：2026-11-28 23:41 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新核对，不以记忆代替核查。基线提交 SHA：`3951d1c6d4b9437d7ca802a4a56f5b027888d4a7`。

---

## 修订记录

本文件是第六轮完整修订稿，不是补丁。它可以独立阅读。它保留第一至第五轮文档的历史设计记录和 ADR-BA-01～ADR-BA-16 的编号与正文地位，并在此基础上关闭第五轮审查指出的 P0-01 与 P0-02。不得只在第五轮流程之上追加说明，而保留与跨进程线性化语义或统一 `pidfd` 观察语义冲突的旧时序、旧状态机、旧测试描述或“把 `poll` 再提前一行即可消除竞态”的措辞。不得删除旧 ADR、降低测试覆盖，或通过改写术语规避审查发现。

前序文档（全部保持原位，本轮不覆盖、不删改）：

- `docs/cw-09-02-r5-b-r1-r4-bootstrap-authority.md`（第五轮评审稿，2026-11-28 22:50 CST；提交 `3951d1c6d4b9437d7ca802a4a56f5b027888d4a7`；SHA-256 `2c75d56370d36ce67d921e6e56b537050353522f4f111b7c3f1e7387d274d40d`，2445 行，280363 字节）。该文件已纳入 PR #2 分支。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r3-bootstrap-authority.md`（第四轮评审稿，2026-11-28 21:13 CST；提交 `e36d7aa535b350c9232f165630b9ce542ac883c2`）。
- `docs/cw-09-02-r5-b-r1-r2-bootstrap-authority.md`（第三轮评审稿，2026-11-28 19:49 CST；提交 `d7d9c3317e3568efe31f9fc206c87dc8ff4ca4c9`）。
- `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md`（第二轮评审稿，2026-11-28 18:52 CST）。该文件如仍作为未跟踪稿保留在原路径，本轮不覆盖、不删改，也不把它当作当前有效设计的一部分引入本文件。

第五轮独立设计复审**未批准实现（NOT APPROVED）**，并要求本轮以限定范围的设计-only 修订关闭：P0-01（Launcher 存活性检查与 Child 本地线性化之间存在不可消除的跨进程竞态；不得把 `pidfd poll` 与 Child 本地原子状态转换组合成跨进程原子操作），以及 P0-02（统一 `pidfd` 存活性观察语义：Child 检查 Launcher `pidfd` 时强制使用 `poll` / `ppoll`，不得把 `waitid(P_PIDFD, …)` 或 `pidfd_send_signal(pidfd, 0, …)` 当作可互换的 Production Authority 存活证明）。本轮不重新开放已经锁定的架构与协议约束（见第 5 节任务指令对应的既有设计约束，以及 ADR-BA-01～16），不扩展实现范围，不把文档完成写成实现授权。

本轮新增 ADR-BA-17、ADR-BA-18、ADR-BA-19。它们只记录本轮新增的协议约束及其与既有 ADR 的关系，不得覆盖或废止 ADR-BA-01～16 的编号与保留地位。ADR-BA-10 仍然规定：ACK 不是激活许可，唯一线性化点是进入 `PRODUCTION_ACTIVE`。ADR-BA-17 说明该线性化点必须由真正的跨进程提交原语实现，而不是由“最后一次成功 `poll` 之后的 Child 本地原子存储”实现。ADR-BA-13 的**意图**（不得在启动器退出后接受 COMMIT，包括已进入内核套接字队列的 COMMIT）保持有效；其第五轮**机制**（接收后及本地切换前各做一次 `pidfd` 检查，再由 Child 本地 CAS 进入 `PRODUCTION_ACTIVE`）被明确判定为不足以实现该意图，由 ADR-BA-17 给出可执行机制。

### 第六轮必须关闭的问题与对应修订

| 修订 | 关闭的威胁 / 缺口 | 设计结论 | 主要修订章节 |
|---|---|---|---|
| 第六轮 P0-01：启动器存活检查与 Child 线性化之间的跨进程竞态 | 第五轮 Route A 要求在进入 `PRODUCTION_ACTIVE` 前再做一次 `pidfd` 存活检查，但仍存在窗口：(1) Child 对启动器 `pidfd` 的最后一次成功 `poll` 返回；(2) 启动器随即退出；(3) Child 执行本地原子状态转换进入 `PRODUCTION_ACTIVE`。`pidfd poll` 与 Child 进程内的原子存储不是同一个原子操作。不得声称把 `poll` 移到状态转换前一行就能消除该竞态。`SCM_CREDENTIALS` 只证明发送时刻身份，不证明线性化时刻发送者仍然存活；内核 `SOCK_SEQPACKET` 队列中的 COMMIT 在发送者退出后仍可被读出 | **判定方案 A 不适用，不得作为本协议的正式语义。** 方案 A 只提供“最后一次成功 `poll` 时启动器存活”，不提供“Child 线性化时启动器仍存活”，并与既定 fail-closed 要求直接冲突。既定要求（继承自 R5-B-R1-R3/R4 并经第五轮 Route A 意图确认）是：COMMIT（包括已进入内核套接字队列的 COMMIT）不得在启动器退出之后被接受；若启动器在 COMMIT 被接收并完成有效性验证之前退出，或在验证过程中退出导致有效性无法完成，必须失败关闭，不得进入 `PRODUCTION_ACTIVE`；唯一线性化点之后的启动器退出不撤销已激活 Runtime。方案 A 若被采纳，将把无法检测的退出描述成已被协议处理，并需要删除“线性化前启动器退出必须阻止激活”等绝对性表述，从而降低安全语义。本轮拒绝为此通过审查而降低安全语义。**本轮选择方案 B 作为正式协议语义：** 引入进程共享、健壮（robust）的提交权互斥量（Commit Authority Object）。启动器在活着时持有该提交权，并在收到并验证 `COMMIT_VERIFIED_READY` 之后，以一次只能由活着的所有者执行的 `pthread_mutex_unlock` / 等价健壮 futex 解锁作为进入 `PRODUCTION_ACTIVE` 的唯一线性化操作。启动器在持有提交权期间退出、崩溃或被杀死，内核通过 robust list 在 futex 字上设置 `FUTEX_OWNER_DIED`，Child 观察到 `EOWNERDEAD`（或超时失败关闭），不得激活。不得把 `pidfd poll` 加 Child 本地 CAS 写成跨进程原子操作。详见第 1.8、5.11、6.7.3、6.8 节与 ADR-BA-17 | §1.8、§5.11、§6.2、§6.5、§6.7.2、§6.7.3、§6.8、§6.9、§6.9.1、§6.11、T-14、XT-07、DT-06、ADR-BA-17 |
| 第六轮 P0-02：统一 pidfd 存活性观察语义 | 第五轮把 `poll` / `ppoll`、`waitid(P_PIDFD, …)` 与 `pidfd_send_signal(pidfd, 0, …)` 列为可互换的启动器存活证明。这不成立。`waitid(2)` 用于等待**调用进程的子进程**状态变化；`P_PIDFD` 只等待“该 pidfd 所指的、且必须是调用者之子进程”的对象，Child 用它检查父进程启动器既不适用，也不得作为通用存活检测替代。`pidfd_send_signal(pidfd, 0, …)` 在目标已终止并被 wait/reap 时返回 `ESRCH`；对仍为 zombie、尚未被 reap 的任务，signal 0 的存在性检查可以成功，因而不是“仍在主动执行”的充分证明 | Child 检查启动器 `pidfd` 时，**强制且仅允许**使用 `poll` 或 `ppoll`。必须按第 5.4.1 节事件表处理 `POLLIN`、`POLLHUP`、`POLLERR`、无效 FD、系统调用失败与一切歧义状态，并区分 running / zombie / already-reaped。`waitid(P_PIDFD, …)` 不得作为 Child 等待其父进程启动器的通用存活检测替代方案；该路径必须被禁止。`pidfd_send_signal(pidfd, 0, …)` 不得作为 Production Authority 的存活性依据。二者若保留，只可用于诊断、测试监督者回收或启动器对其子进程的 wait/reap，且必须明确标注，禁止将其结果当作生产激活条件。`pidfd poll` 对退出、zombie 与 reap 的可观察语义以 `pidfd_open(2)` 为准：任务成为 zombie 时 fd 变为可读（`POLLIN` / `EPOLLIN`）；被 reap 后产生 hangup（`POLLHUP` / `EPOLLHUP`）。上述观察只证明**调用返回时**的内核可见状态，不能与 Child 本地存储组合成跨进程原子操作。详见第 5.4、5.4.1、5.11 节与 ADR-BA-18 | §5.4、§5.4.1、§5.11、§6.7.2、DT-06-B～F、ADR-BA-18 |
| 线性化点的实现方式（不改变“唯一线性化点是 PRODUCTION_ACTIVE”） | 第五轮把线性化点写成“Child 完成 COMMIT 验证（含第二次 pidfd 检查）并在同一模块私有临界区内本地切换到 PRODUCTION_ACTIVE”。该写法把本地 CAS 当成了跨进程提交 | ADR-BA-10 保留：ACK 不是激活许可；唯一线性化点仍是进入 `PRODUCTION_ACTIVE`。ADR-BA-17 规定该进入动作由启动器对其持有的进程共享健壮互斥量执行成功解锁来实现（只能由活着的所有者执行），而不是由 Child 在最后一次成功 `poll` 之后做本地原子存储来实现。Child 在观察到一次干净的解锁（不是 `EOWNERDEAD`）并且 COMMIT 帧验证已通过之后，才允许把本地协议状态记为 `PRODUCTION_ACTIVE` 并对生产开放 Runtime。该本地记录是对已经发生的线性化的观察与副作用门禁，不是第二个线性化点，也不是“启动器在 Child 写本地变量的那条指令上仍然存活”的证明 | §6.2、§6.7.3、§6.8、ADR-BA-10（关系说明）、ADR-BA-17 |
| DT-06 / XT-07 按方案 B 扩展确定性场景 | 第五轮 DT-06 的十个场景与 XT-07 仍以“第二次 poll 之前退出则失败关闭、本地切换之后退出则不撤销”为轴，没有覆盖 poll 成功之后、本地切换之前的核心竞态，也没有统一禁止错误的 pidfd 观察接口，也没有覆盖提交权原语自身的故障 | 保留 DT-06-01～10 与既有 XT-07 覆盖，并新增 DT-06-A～F、方案 B 故障注入 DT-06-G～J，以及 XT-07-A～E 与 XT-07-F～I。全部使用第 16.4 节屏障，禁止 sleep 或随机调度。新增屏障 B8a / B8b / B8c / B10，分别停在最后一次 `poll` 之后、`COMMIT_VERIFIED_READY` 已发送但提交权尚未释放、以及提交权已释放但 Child 尚未完成本地观察 | §16.2、§16.3、§16.4 |

### 方案选择（摘要）

本轮必须且只选择一种协议语义，不得混用或含糊处理。完整分析与引用见第 1.8、5.11 节。

- **方案 A（重新定义存活性保证边界）：不适用，拒绝作为正式语义。** 它诚实承认最后一次成功 `poll` 之后、Child 本地线性化之前启动器仍可能退出，并把该窗口内的退出规定为“协议不保证能检测、拒绝或回滚”。这不能满足既定 fail-closed 要求，因为该要求禁止在启动器退出之后接受 COMMIT 并进入 `PRODUCTION_ACTIVE`。本轮不为通过审查而降低该安全语义。
- **方案 B（真正的跨进程同步 / 提交机制）：采纳，作为正式协议语义。** 使用 Linux 进程共享健壮互斥量（`PTHREAD_PROCESS_SHARED` + `PTHREAD_MUTEX_ROBUST`，实现于 `memfd` 上的共享映射，并由 `set_robust_list(2)` / glibc 健壮锁协议在 `do_exit()` 时由内核设置 `FUTEX_OWNER_DIED`）。启动器持有提交权直至在活着时显式释放；Child 只能通过一次干净的加锁（返回 0，而不是 `EOWNERDEAD` / `ENOTRECOVERABLE`）证明自己取得了合法释放后的观察权。`PRODUCTION_ACTIVE` 的唯一线性化点是启动器成功解锁该互斥量的那次内核中介操作。
- **明确拒绝的伪方案：** 把 `pidfd poll` 与 Child 本地 CAS 组合描述成跨进程原子操作；把 `waitid(P_PIDFD)` 或 `pidfd_send_signal(..., 0)` 当作与 `poll` 可互换的存活证明；把缩短竞态窗口、增加一次 `poll` 或修改措辞当作安全保证。

若审查认为健壮 futex 的 residual（例如用户态 robust list 被破坏时内核无法标记 `FUTEX_OWNER_DIED`）使方案 B 在某些故障下只能依赖超时失败关闭，则该残余必须按第 17.5 节第 12 项承认，而不得改用方案 A 去“定义掉”核心窗口。该残余的安全后果是：在 list 损坏且未超时之前，Child 可能阻塞；超时到达后必须失败关闭，不得激活。这与“启动器已死却仍进入 `PRODUCTION_ACTIVE`”不同。

### 第五轮已提交、本轮保留但仍非正式批准的内容

第五轮文档关闭了第四轮指出的部分 P1（规范编码、`ACK_SENT`、`CLOCK_BOOTTIME` 时间语义、DT-06 / XT-07 的确定性控制平面骨架），并把 Route A 的**意图**写入 ADR-BA-13。这些工作被本轮保留为历史设计输入，**不是整体设计已获批准，也不是第五轮 P0-01 已被正确关闭**。第五轮 P0-01 的机制在本轮被判定为不足以实现其自身意图。下列第五轮结论在与本轮方案 B 及统一 `pidfd` 观察语义不冲突的范围内保持有效；冲突处以本轮第 1.8、5.4、5.11、6.7.2、6.7.3、6.8、6.9、6.9.1 节为准。


### 第五轮当时给出的修订（保留为历史记录，非正式批准，其中 P0-01 机制已由本轮废止）

下表是第五轮文档对其审查项的原有结论，本轮完整保留以便对照。其中“R6 Route A”一行的**意图**由本轮保留，其**机制**（两次 pidfd 检查后由 Child 本地原子切换）已被第六轮 P0-01 判定为不足以消除跨进程竞态，不得再当作可实现定义。本轮正式语义见上文“第六轮必须关闭的问题与对应修订”与第 1.8 节。

| 修订 | 关闭的威胁 / 缺口 | 设计结论 | 主要修订章节 |
|---|---|---|---|
| R6 Route A：COMMIT 接收时启动器必须仍然存活（第五轮 P0-01；机制已由第六轮废止） | 第四轮允许“启动器已发送 COMMIT、消息仍在内核队列中、随后启动器退出”时，只要子进程稍后成功接收并完成验证，即可进入 `PRODUCTION_ACTIVE`。这把“启动器曾经发送过 COMMIT”解释成“子进程可以在启动器退出后继续接受已排队 COMMIT”。`SCM_CREDENTIALS` 只证明发送时刻的身份，不证明接收与验证时刻发送者仍然存活 | 锁定 Route A。子进程收到 COMMIT 时必须验证发送时 `SCM_CREDENTIALS`，确认发送者是先前已验证的启动器实例，并在 COMMIT 接收与验证的整个阶段证明已持有的启动器 `pidfd` 仍然指向**存活的**原启动器实例，同时与已绑定的 PID、`starttime`、`boot_id`、UID/GID、socket inode、`nonce`、`authority_id` 和 `S` 一致。若启动器已退出、`pidfd` 已失效、进程实例不一致、凭据缺失或验证结果存在歧义，必须拒绝 COMMIT 并进入 `ABORTED`。不得用缓存 PID、历史 `starttime`、已退出进程的退出状态或普通日志替代该检查。启动器在 COMMIT 被接收并完成验证之前退出，或在验证过程中退出导致无法完成有效性验证：失败关闭，不得进入 `PRODUCTION_ACTIVE`。子进程完成验证并原子切换到 `PRODUCTION_ACTIVE` 之后，启动器再退出：不撤销已激活的 Runtime。线性化点仍是 ADR-BA-10 规定的那一时刻 | §1.7、§5.4、§6.5、§6.7.2、§6.8、§6.9、§6.9.1、§6.11、T-14、XT-07、DT-06、DT-25、ADR-BA-13 |
| R7 锁定签名与绑定的规范字节编码（P1） | 第四轮使用“规范化加密哈希 / 规范化编码”等表述，未锁定字段顺序、Unicode 规范化、整数宽度与字节序、可选字段与 null、缺失/重复/未知字段、数组与对象的确定性序列化、被签名字节范围、算法标识和 `key_id` 编码。不同字段排列或不同 Unicode 表示可能产生可被接受的等价签名输入 | 锁定 RFC 8949 §4.2.1 Core Deterministic Encoding（CDE），并附加本协议限制：仅定长编码、禁止浮点与不定长、仅整数键、验证时必须再编码并要求字节全等。绑定值 `hello_binding`、`consumption_binding`、`assembly_prepare_binding`、`assembly_ready_binding` 一律为对指定字段集之 CDE 字节的 SHA-256。签名锁定为 RFC 9052 `COSE_Sign1` + Ed25519（COSE alg -8，RFC 8032 PureEdDSA）。不同字段排列、不同 Unicode 表示、重复字段、未知字段或非 CDE 序列化不得被接受 | §6.3、§6.12、§7.8、ADR-BA-14 |
| R8 修正 `ACK_SENT` 状态机（P1） | 第四轮状态机把“子进程发送 ACK，并完成本地消费”写成一步，将 ACK 发送与 Authority Consumption 合并描述，造成时序歧义 | 必须显式区分 `AUTHORITY_VERIFIED`、`ACK_SENT`、`AUTHORITY_CONSUMED`、`ASSEMBLY_PREPARED`、`ASSEMBLY_READY_SENT`、`COMMIT_VERIFIED`、`PRODUCTION_ACTIVE`、`ABORTED`。ACK 只证明 Authority 已验证，不代表已消费、已准备或已激活。第 6.2 节为全部十一个协议状态给出进入条件、允许与禁止操作、成功与失败转换，以及进程退出处理 | §6.2、§6.3、§6.4、§7.5、ADR-BA-15 |
| R9 严格时间语义（P1） | 第四轮规定短时窗与 `issued_at` / `expires_at`，但未定义 wall clock 与 monotonic / boottime 的选择、`boot_id` 对有效性的约束、时钟回拨与跳变、休眠恢复、跨进程时间基准，以及各阶段检查点 | 有效性判定锁定为同一 `boot_id` 下、内核范围共享的 `CLOCK_BOOTTIME` 纳秒值；不得用 `CLOCK_REALTIME` 作接受条件。不同 `boot_id` 的 boottime 值不得比较。时钟读取失败、回拨、过期、`boot_id` 变化或无法可靠验证时一律失败关闭。墙钟时间仅可作审计，不得作有效性依据 | §6.13、§7.8、§8.2、ADR-BA-16 |
| R10 DT-06 与 XT-07 必须确定性执行（P1） | 第四轮 DT-06 把“COMMIT 已发送、子进程尚未接收、启动器退出”写成两种不确定对照，且未禁止以 sleep、随机调度或“尽可能让启动器先退出”构造时序 | 禁止 sleep、随机调度或竞态碰运气。必须用显式同步屏障、测试控制 IPC 与进程控制（含 `SIGSTOP` / `SIGCONT` 与 `waitid` 确认退出）构造十个规定场景，且结果可重复。按 Route A，启动器在子进程完成 COMMIT 接收与验证之前退出，一律不得激活，即使 COMMIT 已进入内核队列 | §16.2 XT-07、§16.3 DT-06、§16.4 |

### 第四轮已关闭并在本轮保留的问题

下列第四轮结论全部保持有效。第六轮只在与方案 B、统一 `pidfd` 观察语义冲突的措辞上作一致性修订，不重新开放这些决策。

| 修订 | 关闭的威胁 / 缺口 | 设计结论 |
|---|---|---|
| R1 补齐最终提交协议（P0） | 第三轮流程为 HELLO → AUTHORITY → ACK → 启动器验证 ACK / 关闭通道 → 子进程消费 Authority → Runtime Assembly → Production Identity。ACK 只证明 Authority 已验证。启动器随后退出时，子进程仍可能继续消费并进入生产可用状态。文档不得把 `SCM_CREDENTIALS`、`SO_PEERCRED`、EOF、`poll` 或一次性存活检查写成覆盖后续时间窗口的持续存活保证 | 协议状态必须区分 AUTHORITY_VERIFIED、AUTHORITY_CONSUMED、ASSEMBLY_PREPARED、ASSEMBLY_READY_SENT、COMMIT_VERIFIED、PRODUCTION_ACTIVE。推荐并锁定的线序为 HELLO → AUTHORITY → ACK → AUTHORITY_CONSUMPTION → ASSEMBLY_PREPARE → ASSEMBLY_READY → COMMIT → PRODUCTION_ACTIVE。ACK 之后的消费与装配准备不得开放生产。只有子进程完成 COMMIT 验证并原子切换到 PRODUCTION_ACTIVE 的那一时刻，才是最终提交的线性化点。启动器在 COMMIT 被合法接受前退出，一律不得建立 Production Identity，不得对生产开放 Runtime，不得产生持久化副作用。第五轮以 `ACK_SENT` 插入该线序，并以 Route A 进一步规定“合法接受”包含接收与验证期间的启动器存活证明；线性化点本身不变 |
| R2 补齐启动器进程实例绑定（P1） | 第三轮允许子进程把 `SCM_CREDENTIALS.pid == SO_PEERCRED.pid` 当作“当前帧来自原始启动器实例”的主要对照；`S` 只完整记录了子进程 `starttime` / PID 提示，启动器 `starttime` 不是强制字段；PID 重用、FD 转交、同 UID 进程和旧握手重放的拒绝规则不完整 | 启动器必须在创建 `socketpair` 之前记录自身启动实例。`S` 必须同时包含两端独立的进程实例字段和两端独立的 socket inode，以及 `nonce` 与 `authority_id`。Authority 封印覆盖上述全部字段。子进程必须强制验证启动器 PID 提示、real UID/GID 和 `launcher_starttime`；`launcher_starttime` 不是可选项。发送者身份仍是发送时 `SCM_CREDENTIALS`；进程实例绑定是额外且强制的，不得用 PID、`boot_id` 或单独的 `/proc` 查询代替发送者身份。本轮采用随 AUTHORITY 帧传递启动器 `pidfd` 的机制，并规定其信任边界、生命周期和失败语义 |
| R3 以 `SOCK_SEQPACKET` 锁定消息边界（P1） | 第三轮使用 `socketpair(AF_UNIX, SOCK_STREAM, 0, sv)`，却把每次 `sendmsg` / `recvmsg` 写成完整帧，未处理短写、部分读取、控制消息与字节位置的关联，以及一次 `recvmsg` 跨越多个逻辑帧 | 本协议锁定 `socketpair(AF_UNIX, SOCK_SEQPACKET, 0, sv)`。每个 `sendmsg` 是一个完整应用帧，每个成功的 `recvmsg` 返回恰好一个完整帧（除非被截断）。必须定义最大帧长、`MSG_TRUNC`、`MSG_CTRUNC`、缺失或重复 `SCM_CREDENTIALS`、非法 ancillary data、重放与乱序、以及发送/接收失败。`SOCK_SEQPACKET` 不可用时 fail-closed，不得静默降级为 `SOCK_STREAM`，更不得降级为仅 PID 检查 |
| R4 锁定 `pidfd` 获取与回收前提（P1） | 第三轮写“`fork` 后立即 `pidfd_open`”，但未锁定 SIGCHLD 配置，也未处理 `SIGCHLD=SIG_IGN`、`SA_NOCLDWAIT` 或其他线程提前 `wait` / reap 导致的 PID 重用窗口 | 主路径锁定为 `clone3(CLONE_PIDFD)`，使 `pidfd` 与子进程创建原子绑定。`fork()` + `pidfd_open()` 只在明确满足回收前提时作为 fallback：不得 `SIGCHLD=SIG_IGN`，不得 `SA_NOCLDWAIT`，不得有其他线程或组件在 `pidfd_open` 成功前 reap。任一路径前提不满足或系统调用失败，一律 fail-closed，不得声称 PID 已与 `pidfd` 可靠绑定，不得静默降级为仅 PID 检查 |
| R5 明确 `SCM_CREDENTIALS` 的 real UID/GID 语义、内核版本与密钥材料 | 第三轮把发送时凭据中的 UID/GID 写得过于笼统，未区分 real / effective / saved，未列出内核最低版本，也未把 Deployment Credential、Authority 签名私钥和子进程验证公钥写成可分离的材料 | `SCM_CREDENTIALS` 默认携带发送进程的 **real** UID/GID，不是 effective UID/GID。必须定义两端的 real/effective/saved 凭证、降权阶段、特权发送者是否可指定非自身凭据，以及对 `CAP_SYS_ADMIN`、`CAP_SETUID`、`CAP_SETGID` 的信任假设。对使用的 Linux API 列出最低内核版本；能力不可用时明确拒绝或安全 fallback。签名成功只证明某次私钥持有者签发了这些字节，不证明当前进程实例仍然存活 |

本轮不重新开放、也不削弱：

- ADR-BA-01：公开 Bootstrap 仅 attach-or-refuse；不得公开首次装配。
- ADR-BA-02：OS / 部署权限为信任根；官方 CLI 不是信任根。
- ADR-BA-03：受控启动器与进程绑定 Authority。机制细节由 ADR-BA-09 及 ADR-BA-10～16 补全，架构决策不变。
- ADR-BA-04：外部化 Canonical Process Trust Module（`dist/process-trust.js`）。
- ADR-BA-05：OpenBot 遵循同一启动协议；无环境变量特权，无声明式例外。
- ADR-BA-06：生产身份建立为 ESM-only；CJS / Worker / 子进程独立建立必须拒绝；不得继承已消费的主实例 Authority。
- ADR-BA-07：平台 Attestation 不作为本轮主控。
- ADR-BA-08：启动器清理恶意 preload。
- ADR-BA-09：`SO_PEERCRED` 仅为创建时凭据；发送时身份以 `SCM_CREDENTIALS` 为准；双向握手方向保持不变。
- ADR-BA-10：最终 COMMIT 与 `PRODUCTION_ACTIVE` 线性化点保持不变。
- ADR-BA-11：`SOCK_SEQPACKET` 与消息边界保持不变。
- ADR-BA-12：`pidfd` / `clone3` 进程实例绑定与回收前提保持不变。
- 第三轮已认可的对等凭据语义与双向握手方向（创建时凭据 ≠ 发送时凭据；启动器不得用 `SO_PEERCRED` 鉴定继承 FD 的子进程）。
- 双 Bundle 共享 `dist/process-trust.js`；Canary 只能检测，不得授权。
- R5-A 与 R5-B-R2 全部非回归要求，以及全部 fail-closed 原则。

---

## 0. 基线与范围

### 0.1 已核对基线

下列基线于 2026-11-28 23:41 CST 在 `/workspace/cogniweave` 重新核对，不以任务描述中的“已知基线”代替核查。

| 项 | 值 |
|---|---|
| 仓库 | https://github.com/flykingvip-cloud/cogniweave |
| 分支 | `cw-09-02-trusted-actor-binding`（跟踪 `origin/cw-09-02-trusted-actor-binding`） |
| 工作区 HEAD | `3951d1c6d4b9437d7ca802a4a56f5b027888d4a7`（`docs: add R5-B-R1-R4 bootstrap authority threat model`） |
| 实现代码 tip | `42a387a02b6be81c9ccee863ec3df60184805a9d`（其后仅有文档提交 `d7d9c33`、`e36d7aa` 与 `3951d1c`） |
| Base 分支 | `cw-09-01-canonical-scope-auth`（已核对 tip：`8c758b9207289f7fd4338ffda004bbd44da03857`） |
| origin/main | `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91` |
| R5-B-R1 | `ae004b6276b6516310b65901ac649d0ea6b20d3e` |
| R5-B-R2 / 实现代码 | `42a387a02b6be81c9ccee863ec3df60184805a9d` |
| 第三轮文档提交 | `d7d9c3317e3568efe31f9fc206c87dc8ff4ca4c9` |
| 第四轮文档提交 | `e36d7aa535b350c9232f165630b9ce542ac883c2` |
| 第五轮文档提交 / 当前 PR #2 Head / 本轮基线 HEAD | `3951d1c6d4b9437d7ca802a4a56f5b027888d4a7` |
| PR | https://github.com/flykingvip-cloud/cogniweave/pull/2 ，Open，未合并；base 分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857` |
| 第五轮威胁模型 | `docs/cw-09-02-r5-b-r1-r4-bootstrap-authority.md`（已跟踪，与 HEAD / origin 一致，SHA-256 `2c75d56370d36ce67d921e6e56b537050353522f4f111b7c3f1e7387d274d40d`，2445 行，280363 字节，撰写于 2026-11-28 22:50 CST；本轮不修改该文件或其审计副本） |
| 第四轮威胁模型 | `docs/cw-09-02-r5-b-r1-r3-bootstrap-authority.md`（已跟踪，本轮不修改） |
| 第三轮威胁模型 | `docs/cw-09-02-r5-b-r1-r2-bootstrap-authority.md`（已跟踪，本轮不修改） |
| 第二轮威胁模型 | `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md`（未跟踪本地遗留稿，本轮保留原文件，不覆盖，也不把它当作当前有效设计引入本文件） |
| 撰写前工作区脏状态 | 仅未跟踪文件 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md`；无其它源码、构建或测试改动。本轮结束时只允许再增加未跟踪的第六轮文档路径，不得改动 HEAD 或运行时代码 |

前序独立复审立场（来自授权指令与前序文档，本文不重新裁决）：

- R5-A-R1-R4：ACCEPTED WITH GAPS
- R5-B-R1：NOT ACCEPTED
- R5-B-R2：源码审查通过
- R5-B：NOT ACCEPTED
- 本威胁模型第一轮：NOT APPROVED
- 本威胁模型第二轮：NOT APPROVED（当时的 P0-01：`socketpair()` 之后误用 `SO_PEERCRED` 验证继承该 FD 的子进程身份）
- 本威胁模型第三轮：对等凭据语义、双向握手方向与 ADR-BA-01～08 作为已认可设计予以保留；第三轮文档本身仍不是实现授权。第三轮流程以 ACK 为握手终点，第四轮认定该终点不充分，必须补齐最终提交
- 本威胁模型第四轮：最终提交协议、两端进程实例绑定、`SOCK_SEQPACKET`、`pidfd` / `clone3` 前提、ADR-BA-10～12 作为已认可设计予以保留；第四轮文档本身仍不是实现授权，独立复审未批准实现，并指出必须关闭的第五轮 P0-01 与 P1
- 本威胁模型第五轮：NOT APPROVED。第五轮补齐了规范编码、`ACK_SENT`、时间语义与确定性测试骨架，并把 Route A 的意图写入 ADR-BA-13，但第五轮 P0-01 的机制（`pidfd poll` 后 Child 本地原子切换）未关闭跨进程竞态，P0-02 的可互换观察接口不成立。不得把第五轮的部分通过项写成整体设计已获批准

本设计只针对：在已锁定的 Bootstrap Authority 架构、第三轮已认可的对等凭据 / 双向握手方向、第四轮已认可的最终提交协议 / 消息边界 / `pidfd` 生命周期前提，以及第五轮已写入但机制不足的 Route A 意图与 P1 编码 / 状态机 / 时间语义之下，关闭第六轮 P0-01 与 P0-02，并更新相应状态机、威胁模型与测试设计。第三轮已关闭的协议 P0（不得用 `SO_PEERCRED` 鉴定继承 FD 的子进程）、第四轮已关闭的协议 P0-02（最终提交与唯一线性化点是 `PRODUCTION_ACTIVE` 这一规定本身）、第二轮已关闭的三项架构 P0，以及第五轮 ADR-BA-14～16 的编码与时间语义保持锁定，不重新开放。本轮改变的是进入该唯一线性化点的**实现原语**，以及启动器 `pidfd` 的**唯一允许观察方式**。

### 0.2 本轮只做与明确不做

只做：撰写本完整威胁模型修订稿，路径为 `docs/cw-09-02-r5-b-r1-r5-bootstrap-authority.md`，并保留一份字节级相同的审计副本 `/workspace/cogniweave-audit/cw-09-02-r5-b-r1-r5-bootstrap-authority.md`，等待第六轮独立设计复审。第五轮 `r1-r4`、第四轮 `r1-r3`、第三轮 `r1-r2` 与第二轮 `r1-r1` 文档保持原位，本轮不修改。

不做：实现 Authority 验证机制、`socketpair` 协议、`clone3`、最终提交状态机、规范编码器、测试控制平面或任何运行时代码；创建官方启动器；新增或修改测试；修改生产/授权/运行时源码；修改 `package.json` exports 或 `scripts/build-sdk.mjs`；运行 typecheck / build / `pnpm test` 或任何实现测试；提交、暂存、推送；创建分支；合并 PR；更新 `main`；启动 CW-09-03；生产迁移或切流；建立第二套 Agent Runtime；重建 Identity Provider；重建 Credential Vault；实施平台 Attestation；修改 OpenBot 或 Knowledge SDK；创建生产凭据或密钥；创建或修改 GitHub Issue；删除或放宽既有授权与 Mixed Configuration 检查。

若当前代码无法支持某项设计，只在本文记录为不兼容项或后续实现任务，不得自行实现变通。不得把本文描述成已实现或已验证。不得把设计级测试矩阵写成已经运行的测试。不得把文档完成、上传或自检表述为设计已获批准。

本文件明确区分三类陈述：

- **已经确定的设计**：ADR-BA-01 至 ADR-BA-19 以及正文中以“锁定”表述的协议规则，包括方案 B 为正式语义、方案 A 不适用、以及第 5.4.1 节统一 pidfd 观察。它们仍须经独立复审确认后才能成为实现授权。
- **待验证的实现假设**：例如官方启动器能够发出 `clone3` / `SOCK_SEQPACKET` / `CLOCK_BOOTTIME` 读取、能够创建并操作进程共享健壮互斥量（含 `set_robust_list` 注册）、测试夹具能够在不修改发布构建的前提下提供确定性屏障。这些是获批后的实现前置条件，不是已经在当前 HEAD 验证的能力。
- **平台限制**：第 17.5 节列出的模型边界，包括无法证明线性化点之后启动器仍然存活、不存在 Child 侧“存活检查与本地存储”的单一内核原子绑定、robust list 损坏时只能靠超时失败关闭、Node 库无法鉴定公开 API 调用者、信任根失陷与内核级伪造超出本模型。

---

## 1. 设计摘要与明确决策

### 1.1 必须回答的核心问题

在普通 Node.js 应用代码可以控制模块加载顺序、调用公开 SDK API、修改环境变量并启动子进程的前提下，系统凭什么认定某次生产 Bootstrap 是由可信部署主体授权，而不是由普通应用自行发起？

**答案（架构层面锁定，与第二轮、第三轮相同，第四轮已补齐最终提交与两端进程实例依据，本轮再锁定方案 B 提交权线性化、第 5.4.1 节统一 pidfd 观察、规范编码、`ACK_SENT` 与时间语义）：** 系统认定的依据不是进程内任何自我声明，而是一次可验证的、由 Trusted Deployment Control Principal 通过权限分离的官方启动器签发的、绑定本次进程启动实例的一次性 Bootstrap Authority。该 Authority 只能由官方启动路径在普通应用模块执行之前，经过第 6 节规定的双向身份验证、验证、一次性消费、Runtime Assembly 准备，并在合法 COMMIT 被接受之后，才完成 Production Runtime 的生产激活。冻结的 `process.env`、`process.argv`、模块私有变量、闭包、TypeScript `private`、公开函数调用顺序、调用方自声明参数、PID 相等、或“存在一个继承来的 FD”，都不得作为独立信任根。冻结环境声明永远只是 Process Environment Claim，永远不是 Bootstrap Authority，也永远不是 Production Identity。

本轮补充：

- 启动器认定“握手消息由本次派生的目标子进程发出”，依据的是消息发送时由内核附着的 `SCM_CREDENTIALS`，以及通过 `clone3(CLONE_PIDFD)`（或满足前提的 `fork` + `pidfd_open`）获得的、绑定该进程实例的 `pidfd`，再加上 `boot_id` 与强制的 `child_starttime`。依据不是 `socketpair()` 创建时记录的 `SO_PEERCRED`。
- 子进程认定“当前帧来自原始启动器进程实例”，依据的是该帧发送时的 `SCM_CREDENTIALS`、随 AUTHORITY 传递并与封印字段对照的启动器 `pidfd`、强制的 `launcher_starttime` / `launcher_uid` / `launcher_gid`、以及由官方只读验证公钥验证的签名。子进程**不得**把 `SCM_CREDENTIALS.pid == SO_PEERCRED.pid` 当作“消息来自原始启动器实例”的充分或主要证明。`SO_PEERCRED` 只是关于“该 socketpair 由预期启动器 UID 在创建时建立”的次要检查。
- 子进程认定“可以进入生产激活”，依据的不是 ACK，也不是“Authority 已验证或已消费”，也不是“Runtime 对象已构造”，而是：在 ASSEMBLY_READY 已被启动器按发送者身份与进程实例核验之后，子进程收到并验证了与本次 `nonce`、`authority_id` 和启动实例 `S` 一致的 COMMIT，状态机允许提交，并且按第 6.7.2、6.7.3 节完成 COMMIT 帧验证与方案 B 线性化。第 5.4.1 节 `poll` 只提供帧验证阶段的 L-verify；进入 `PRODUCTION_ACTIVE` 必须经过 Commit Authority 的干净释放。唯一线性化点仍是进入 PRODUCTION_ACTIVE（ADR-BA-10），其实现方式由 ADR-BA-17 规定为启动器成功解锁提交权，而不是子进程在最后一次成功 `poll` 之后的本地原子切换。COMMIT 帧被读到或验签通过，不证明已经线性化，也不证明启动器在线性化点之后仍然存活。若启动器在提交权被干净释放前退出，不得进入 `PRODUCTION_ACTIVE`。

### 1.2 必须区分的概念

以下概念互不自动升级。任何把其中一项误当作下一项的推理，都视为设计错误。

**Process Environment Claim（进程环境声明）。** 在 Canonical Process Trust Module 求值时，从当时的 `process.env` 冻结下来的一份只读声明。当前实现捕获的字段包括：`COGNIWEAVE_RUNTIME_MODE`（精确值 `production` 只表示生产请求，不是生产身份）、`COGNIWEAVE_BOOTSTRAP_AUTHORITY_ID`（当前只是字符串标签，不是不可伪造的启动凭据）、`COGNIWEAVE_ENGINE_ENVIRONMENT`（须为 `service` 或 `cloud` 才可能进入正式生产装配）、后端选择器与一份永不审计的 secret bag，以及测试夹具标记 `VITEST=true` 或 `COGNIWEAVE_TEST_HARNESS=1`。冻结只防止求值之后的篡改改写已捕获声明；它不证明求值之前的来源可信。

**Deployment Credential（部署凭据）。** 仅 Trusted Deployment Control Principal / 其 Supervisor 能交给官方启动器的部署级授权材料。它授权启动器使用 Authority 签名私钥签发本次启动的 Bootstrap Authority，其本身不进入应用进程，也不作为公开 API 参数。子进程不得持有该凭据。它与签名私钥、验证公钥不是同一个对象，见第 7.8 节。

**Authority 签名私钥（Authority Signing Private Key）。** 用于对 AUTHORITY 帧与 COMMIT 帧做封印或签名的私钥。只允许官方启动器进程（及其安装阶段的部署主体）访问。不得进入子进程，不得写入环境、argv、日志、审计或应用可访问文件系统。

**官方验证公钥（Official Verification Public Key）。** 由 Trusted Deployment Control Principal 安装在固定、只读、root 所有或镜像不可变路径上的验证密钥，供官方启动路径验证 AUTHORITY 与 COMMIT 的封印。该密钥的完整性属于部署信任根，不是进程环境声明，也不得从 `process.env`、argv 或调用方参数加载。

**Bootstrap Authority（可信启动授权）。** 由已获得 Deployment Credential 并持有签名私钥的官方启动器为**这一次**目标进程启动实例铸造、经进程外一次性通道交付、由官方启动路径验证并一次性消费的启动授权。它证明：本次正式生产装配得到了普通应用调用方无法自行签发的可信部署主体授权。它绑定第 8 节定义的启动实例标识 `S`，不得跨进程转交、重放或复用。验证成功、消费成功或签名成功，都不等于生产激活，也不等于启动器进程实例仍然存活。

**Production Identity（正式生产身份）。** 进程信任快照上的正式生产身份，即 `mode === "production"` 且 `productionTrustEstablished === true`，且 `trust.simulated !== true`。只有在官方启动路径成功完成双向握手、验证、消费 Authority、完成 Runtime Assembly 准备，并且合法 COMMIT 已按方案 B 被接受（提交权被活着的启动器干净释放）之后，才允许建立。方案 B 线性化完成之前，不得应用生产身份。被接受是指接收与验证期间启动器仍然存活，而不仅仅是队列中存在过该帧。

**Trusted Runtime Assembly（可信运行时装配）与生产激活。** 由官方生产装配路径在 assembly guard 通过后封存的、模块私有的 sealed assembly，是 PREPARED 阶段可以完成的构造结果。公开 handle 不能被同形普通对象冒充。装配一旦成功封存，不可替换。**“已构造 Runtime 对象”不是“已完成生产激活”。** 生产激活是指 Runtime 被允许对生产请求开放，并被允许产生第 6.10 节规定的、必须推迟到 COMMIT 之后的副作用。只有进入 PRODUCTION_ACTIVE 之后才允许生产激活。

**Ordinary Application Caller（普通应用调用方）。** 同一进程内任何能够 import 公开 SDK 并调用其公开函数的代码，包括业务模块、`createTrustedRuntime()` / `createCogniWeaveRuntime()` / `new InMemoryCogniWeaveEngine()` 的调用方、公开 `bootstrapProductionTrustedRuntime()` 的调用方、公开 `runCogniWeaveCli()` 的库调用方，以及通过 Root exports、子路径 exports 或已发布物理文件路径加载 SDK 的调用方。普通应用调用方即使运行在 `environment: "service" | "cloud"` 的配置意图下，也不是 Trusted Deployment Control Principal，也不是官方启动器。

**FD 创建者凭据与消息发送者凭据。** 二者不是同一事实。对 `socketpair()` 而言，`SO_PEERCRED` 描述的是创建该对时的进程（通常是启动器），即使随后由子进程继承其中一个 FD 也不更新。`SCM_CREDENTIALS` 描述的是某次 `sendmsg` 的发送进程。持有被 `dup` 或 `SCM_RIGHTS` 转交的 FD 不是身份：若另一进程在该 FD 上发送，`SCM_CREDENTIALS` 反映的是那一进程。

**发送者身份与进程实例绑定。** 发送者身份由发送时 `SCM_CREDENTIALS` 证明。进程实例绑定由 `pidfd` 加上强制的 `boot_id` 与 `starttime`（两端均强制）证明。二者必须同时成立。PID 相等、`boot_id` 相等、或一次 `/proc` 查询，都不是发送者身份凭据。

**ACK、消费、装配准备、最终提交。** `AUTHORITY_VERIFIED` 只证明子进程已验证 AUTHORITY 帧。`ACK_SENT` 只证明该 ACK 已发出，启动器若核验成功也只观察到“对端已验证”。`AUTHORITY_CONSUMED` 只证明本次 Authority 已在本进程实例被一次性消费。`ASSEMBLY_PREPARED` 只证明 Runtime Assembly 已成功构造，且尚未对生产开放，也尚未产生未经最终提交授权的生产副作用。COMMIT 按方案 B 被接受（启动器成功解锁 Commit Authority）并进入 PRODUCTION_ACTIVE，才是生产激活的线性化点。这些事实不得合并。ACK 尤其不得被写成已经消费、已经准备或已经激活。

### 1.3 禁止的错误推理

1. 环境变量已被冻结，所以生产身份可信。冻结不证明来源，也不证明随后的公开函数调用者。
2. Bootstrap 是唯一公开入口，所以它的调用者可信。“唯一”描述入口数量，不描述调用者身份。
3. 函数不接收参数，所以普通调用方不能滥用。无参数不是授权。
4. 使用闭包、模块私有变量或 TypeScript `private`，所以启动授权一定可信。它们不鉴定调用者。
5. 使用了官方 CLI 或官方 `bin/cogniweave.mjs`，所以具有生产授权。官方 CLI 不是信任根。
6. 普通进程自己创建了 pipe / socketpair，所以具备与启动器等价的通道。自行创建的 IPC 通道不是 Supervisor 交付的 Authority。普通进程也不能通过自建通道让官方启动路径把该进程误认为受控启动器，或让启动器把另一进程误认为本次派生的子进程。
7. 两个 bundle “导入了同一模块名”，所以它们共享一份进程信任状态。在当前 esbuild 分别打包且内联的布局下，模块名相同不表示物理文件与 ESM 实例相同。
8. `Symbol.for(...)` 进程级标记可以授予信任。它只许用于检测第二实例并 fail-closed，预置该标记是否认而不是伪造生产身份的方法。
9. `SO_PEERCRED` 报告了对端 PID / UID，所以启动器已经知道“现在使用这个继承 FD 的是本次子进程”。对 `socketpair()` 而言，该选项在创建时就已记录，fork/exec 之后不会更新为子进程当前身份。
10. 两端 `fstat` 会看到同一个 socket inode。`socketpair` 的两个 FD 是两个不同的 endpoint，各自有 inode。
11. PID 相等，所以是同一个进程实例。PID 会被重用，只能作为辅助提示。
12. 某进程持有继承或转交来的协议 FD，所以它就是合法握手方。持有 FD 不是身份。
13. `SCM_CREDENTIALS.pid == SO_PEERCRED.pid`，所以当前帧来自创建 socketpair 的那个启动器实例。创建时 PID 与发送时 PID 在数值上相等，不能排除启动器 PID 重用，也不能代替 `pidfd` 与强制的 `launcher_starttime`。
14. ACK 已通过，所以 Authority 已被消费，或 Runtime Assembly 已准备完成，或启动器在随后的消费 / 装配窗口内仍然有效。ACK 只证明验证。
15. 已经构造了 Runtime 对象，所以已经完成生产激活。PREPARED 不是 PRODUCTION_ACTIVE。
16. 收到过启动器的发送时凭据、观察到 socket 尚未 EOF、或对 `pidfd` 做过一次存活检查，所以启动器在未来仍会存活。本协议不能，也不得承诺对端在未来持续存活。
17. AUTHORITY 或 COMMIT 的签名验证成功，所以当前启动器进程实例仍然存活。签名证明的是私钥持有者曾签发这些字节，不是当前存活。
18. `SOCK_STREAM` 上的一次 `sendmsg` / `recvmsg` 自然对应一个完整应用帧，且 ancillary data 必然只属于该逻辑帧。字节流不保留应用层消息边界。
19. `fork` 之后只要“尽快”调用 `pidfd_open`，PID 就一定绑定到本次子进程。若子进程在 `pidfd_open` 前被回收，PID 可能已被重用。
20. 启动器曾经发送过 COMMIT，或该帧已进入内核队列，所以子进程可以在启动器退出后继续接受 COMMIT 并进入 PRODUCTION_ACTIVE。方案 B 禁止该推理：排队帧不是线性化，poll+CAS 也不是线性化。
21. 缓存的 PID、历史 `starttime`、已退出进程的退出状态或普通日志，可以替代 COMMIT 接收与验证时对存活启动器 `pidfd` 的检查。
22. 子进程已发送 ACK，所以 Authority 已被消费，或 Runtime 已准备，或已经可以激活。`ACK_SENT` 只证明已验证。
23. 两个进程各自的 monotonic 计数、或未经 `boot_id` 约束的墙钟时间戳，可以直接比较并作为接受条件。时间有效性必须按第 6.13 节失败关闭。

### 1.4 已锁定的三项架构 P0（保持有效）

**架构 P0-01（信任根）。** 生产环境中唯一有权授权 CogniWeave Production Runtime 建立的主体，是 Trusted Deployment Control Principal（拥有安装与启动生产服务之 OS / 部署权限的主体）。它通过 Service Manager / Deployment Supervisor 启动一个权限受限、单独安装的官方启动程序。该启动器是唯一可以取得 Deployment Credential 并铸造 Bootstrap Authority 的程序。官方 CLI 不是信任根。普通 Node.js 进程不能仅凭执行官方 CLI 或自行创建 IPC 通道获得生产授权。启动器被非授权主体替换，或 Deployment Credential 泄漏给同时拥有启动权限的一方，属于信任根失陷；SDK 不能在库内部完整防御，但公开 API 仍必须拒绝首次装配。

**架构 P0-02（生命周期与抢先消费）。** Authority 生命周期为：Trusted Deployment Authority → Launcher Authorization → Process-bound Authority Delivery → Verification → Single Consumption → Runtime Assembly Prepare → Final Commit → Production Activation → Authority Closure。这是对第二轮、第三轮已锁定生命周期的协议补全：必须把“Authority 验证与消费”、“Runtime Assembly 准备”、“最终提交与生产激活”保持为三个不可合并的语义阶段；不得把第三轮的 ACK 或“装配对象已构造”当成生产激活。受控启动路径必须在普通应用模块执行之前完成验证、消费、装配准备，并仅在合法 COMMIT 被接受之后进入生产激活。普通 SDK 模块不得获得首次装配所需的消费能力。公开 Root 撤回首次装配；`bootstrapProductionTrustedRuntime()` 若保留，仅为 attach-or-refuse。`runCogniWeaveCli()` 不得签发、不得绕过官方启动顺序、不得独立建立生产运行时。Authority 绑定第 8 节定义的启动实例标识 `S`，不以 PID 作为安全身份。任何验证失败、通道异常、重放、身份不匹配、COMMIT 缺失或非法、或装配不完整均 fail-closed。

**架构 P0-03（唯一进程信任状态）。** 唯一 Canonical Process Trust Module 发布为 `dist/process-trust.js`。`dist/index.js` 与 `dist/cli.js` 必须 `import ... from "./process-trust.js"`，由 esbuild `external` 加稳定相对说明符保证不被分别内联。ESM 实例身份是解析后的模块 URL。第二份 SDK 副本或第二模块实例必须 fail-closed，且不得共享第一份已封印的内部状态。当前生产身份建立范围是 ESM-only；CJS、Worker Thread、子进程均不得独立建立生产身份，也不得继承已消费的主实例 Authority。

### 1.5 第三轮已关闭、本轮保持的协议 P0（P0-01 Peer Credential）

**协议 P0-01。** 启动器不得使用 `SO_PEERCRED` 证明“现在使用该继承 FD 的进程是本次目标子进程”。双向握手必须分别证明：（1）子进程能够验证当前帧确实来自受信任启动器的本次进程实例；（2）启动器能够验证 Hello、Ack、ASSEMBLY_READY 确实由本次派生的目标子进程在发送时发出；（3）Authority 绑定唯一启动实例 `S`，不能跨进程转交、重放或复用；（4）socketpair 两端 inode 角色没有歧义；（5）验证失败时始终 fail-closed，不产生生产身份或可用 Runtime。该结论由第 5–8 节给出可实现定义，并由 ADR-BA-09 锁定。第四轮与第五轮都不重新开放该决策。

### 1.6 第四轮已关闭、本轮保持的协议 P0（P0-02 Final Commit）

**协议 P0-02。** 官方启动路径不得在 ACK 之后、COMMIT 被接受之前建立 Production Identity，不得对生产请求开放 Runtime，不得产生第 6.10 节规定的必须推迟的生产副作用。最终提交的唯一线性化点仍然是进入 PRODUCTION_ACTIVE（ADR-BA-10）。第六轮规定该进入动作由启动器成功解锁 Commit Authority 实现（ADR-BA-17），而不是由子进程在最后一次成功 `poll` 之后做本地原子存储来实现。本协议区分“COMMIT 已被接受 / 已经线性化”与“启动器在此后仍然存活”；不得承诺对端在线性化点之后持续存活。该结论由第 6.7.3、6.8 节给出可实现定义。本轮不重新开放该线性化点。本轮以 ADR-BA-13 收紧的是 COMMIT 接收与验证时的发送者存活条件，而不是重新定义线性化点。

### 1.7 第五轮协议 P0（COMMIT Sender Liveness / Route A 意图；机制由第六轮废止）

**第六轮修订说明（§1.7）：** 本节保留第五轮对 Route A **意图**的陈述，以便与第 1.8 节对照。该意图仍然有效。本节中关于“接收后立即检查、进入本地临界区前再检查、然后由 Child 原子切换”的**机制**不再是可实现定义，由第 1.8、5.11、6.7.3、6.8 节与 ADR-BA-17 取代。

**第五轮协议 P0-01（历史陈述）。** 本项不是对第三轮“Peer Credential”P0-01 的重开，而是第四轮审查指出的新缺口。子进程在接收 COMMIT 时必须验证发送时 `SCM_CREDENTIALS`，确认发送者是先前已验证的启动器实例，并在接收与验证阶段证明启动器 `pidfd` 仍然指向存活的原实例，同时与已绑定的 PID、`starttime`、`boot_id`、UID/GID、socket inode、`nonce`、`authority_id` 和 `S` 一致。若启动器已退出、`pidfd` 已失效、信息不一致、凭据缺失或结果歧义，必须拒绝 COMMIT 并进入 `ABORTED`。不得用缓存身份、退出状态或“曾经发送过”代替该证明。启动器在 COMMIT 被接收并验证之前退出，或在验证过程中退出导致无法完成有效性验证：失败关闭，不得进入 `PRODUCTION_ACTIVE`。子进程完成验证并原子切换到 `PRODUCTION_ACTIVE` 之后，启动器再退出：不撤销已激活的 Runtime。该结论的**意图**由第 6.5、6.7.2、6.7.3、6.8、6.9、6.9.1 节与 ADR-BA-13、ADR-BA-17 共同落实；其第五轮机制不再作为可实现定义。

### 1.8 本轮关闭的协议 P0（第六轮 P0-01 / P0-02）

#### 1.8.1 既定 fail-closed 要求（不得在本轮降低）

下列要求继承自 R5-B-R1-R3 / R5-B-R1-R4，并由第五轮 Route A 的意图再次确认。本轮不得为了给出一个“可批准的措辞”而削弱它们：

1. COMMIT（包括已经进入 `SOCK_SEQPACKET` 内核套接字队列的 COMMIT）不得在启动器已经退出之后被接受。
2. 若启动器在 COMMIT 被接收并完成有效性验证之前退出，或在验证过程中退出导致有效性无法完成，必须失败关闭，不得进入 `PRODUCTION_ACTIVE`。
3. 唯一线性化点之后的启动器退出，不撤销已经激活的 Runtime。
4. 不得把无法检测的退出描述为已检测、已拒绝或已回滚。
5. 不得把 `pidfd poll` 与 Child 本地原子存储的先后组合描述成一次跨进程原子操作。

因此必须区分两个不同的命题：

- **命题 L-verify：** 在某次 `poll` / `ppoll` 返回时，启动器尚未成为 zombie，也尚未被 reap。
- **命题 L-linearize：** 在进入 `PRODUCTION_ACTIVE` 的那次协议线性化操作发生时，启动器仍然活着（仍能作为该操作的执行者，而不是已经退出后留下的队列消息或过期检查结果）。

方案 A 只提供 L-verify，并把 L-verify 之后到 Child 本地存储之前的窗口定义为“启动器仍可能退出、协议不保证能观测”。这与要求 1、2、4 冲突。方案 B 把线性化操作本身规定为启动器在活着时执行的一次内核中介解锁，从而提供 L-linearize；Child 随后的本地状态记录与 Runtime 开放发生在线性化之后，启动器在那之后退出落入要求 3，而不是落入“未受控窗口内的偷偷激活”。

#### 1.8.2 方案 A 的判定：不适用

若采用方案 A，本轮必须：

- 把最后一次成功的 `poll` 定义为启动器存活性验证的结束点；
- 明确规定在此之后、Child 本地线性化之前，启动器仍可能退出；
- 说明该窗口内退出时的协议结果，以及该结果是否符合系统所需的安全保证；
- 修订一切与此冲突的绝对性表述，包括“线性化前启动器退出必须阻止激活”；
- 明确区分“验证时存活”与“线性化时仍存活”；
- 不得把该窗口内无法检测的退出写成已检测、已拒绝或已回滚。

按上述规则诚实展开，方案 A 的协议结果将是：**该窗口内启动器退出后，Child 仍可能进入 `PRODUCTION_ACTIVE`，且协议不能可靠地检测、拒绝或回滚这一结果。** 这直接违反第 1.8.1 节第 1、2、4 项。因此方案 A **不能满足既定 fail-closed 要求，被判定为不适用，不得作为本协议的正式语义。** 本轮不采用“缩短窗口”“再增加一次 poll”“把线性化定义成 poll 返回那一行”或“改写绝对性措辞”来制造形式上的保证。

#### 1.8.3 方案 B 的选择理由

第 5.11 节逐项分析了候选 Linux 原语后，结论如下：

- 不存在一个由 **Child** 发起的、单一内核原子操作，能够同时（a）证明父进程启动器此刻仍在执行，并且（b）把 Child 地址空间中的协议状态字切换到 `PRODUCTION_ACTIVE`。因此，任何“Child 先 `poll` 再本地 `store` / CAS”的写法都被否决为跨进程原子性声称。
- 存在一个由 **启动器** 发起的、内核中介的操作，能够在启动器仍是活着的所有者时释放提交权，并在启动器于持有期间死亡时给出与干净释放可区分的结果。该操作是进程共享健壮互斥量的成功解锁。Linux 内核在 `do_exit()` 时遍历该线程已注册的 robust list，对仍由其持有的 futex 字原子设置 `FUTEX_OWNER_DIED`（`0x40000000`）并唤醒等待者。glibc / POSIX 把这一结果暴露为 `pthread_mutex_lock` 返回 `EOWNERDEAD`。一次成功的、返回 0 的解锁不能由已经退出的进程执行；一次因死亡导致的“锁变为可获得”也不会表现为干净解锁。
- 因此，把 `PRODUCTION_ACTIVE` 的唯一线性化点实现为“启动器在收到并验证 `COMMIT_VERIFIED_READY` 之后，成功解锁 Commit Authority Object”，可以满足第 1.8.1 节第 1、2 项：启动器退出之后无法再执行该解锁；若它在解锁前退出，Child 得到 `EOWNERDEAD` 或超时，必须失败关闭。第 1.8.1 节第 3 项保持不变：解锁一旦成功，其后的启动器退出不撤销已线性化的生产激活。Child 对互斥量的干净加锁、以及随后把 Runtime 对生产开放，是线性化之后的观察与门禁，不得被写成第二个线性化点，也不得被写成“Child 写本地变量时启动器仍存活”的证明。

方案 B 不是“把 poll 换一种说法”。它改变的是：**谁执行线性化操作，以及该操作在启动器死亡时是否具有与干净提交可区分的内核语义。**

#### 1.8.4 本轮对第五轮 §1.7 的关系

第五轮 §1.7 所记录的 Route A **意图**（不得在启动器退出后接受 COMMIT；验证完成前退出必须失败关闭；线性化之后退出不撤销）由本轮保留，并改由方案 B 实现。第五轮 §1.7 所描述的 **机制**（接收后立即检查、进入本地临界区前再检查，两次成功后再由 Child 原子切换）予以废止，不得再作为可实现定义出现在第 6.5、6.7.2、6.8、6.9、6.9.1 节或测试断言中。ADR-BA-13 保留；其机制部分由 ADR-BA-17 接替。

---

## 2. 威胁模型及攻击者能力

### 2.1 资产

- 正式生产身份与已封存的 Trusted Runtime Assembly，以及生产激活权
- Canonical Store、SQL Client、Migration 与生产 CLI 副作用
- Bootstrap Authority、其一次性通道、ASSEMBLY_READY 与 COMMIT
- Deployment Credential、Authority 签名私钥、官方验证公钥与官方启动器二进制
- 进程信任快照、assembly permit、模块私有 WeakMap 绑定
- 协议 FD、启动器 `pidfd`、子进程 `pidfd`、启动实例标识 `S` 与握手消息

### 2.2 攻击者画像（本模型假设）

攻击者可以是同一主机上的普通应用代码、同一 OS 用户下的普通进程，或能够编写并加载 SDK 的集成宿主代码。其能力包括：

- 在 import SDK 之前或之后修改 `process.env`、`process.argv`、`process.execArgv`
- 以任意顺序 import / 动态 import 公开 Root 与 CLI bundle
- 调用全部公开 SDK API，包括 `bootstrapProductionTrustedRuntime()` 与 `runCogniWeaveCli()`
- 自行创建 pipe、`socketpair`，并把 FD 传给子进程或另一无关进程
- 在自建或转交的 FD 上发送伪造握手消息，包括伪造或重放 HELLO、AUTHORITY、ACK、ASSEMBLY_READY、COMMIT
- 直接执行 `bin/cogniweave.mjs`、`node dist/cli.js` 或 `npx cogniweave`
- 在同一进程加载两份不同安装路径的 SDK
- 设置 `NODE_OPTIONS`、`--import`、`--require`、`--loader`（在其权限范围内）
- 创建 Worker Thread 或 Child Process
- 读取本用户可读的文件、环境与 FD（但不能读取权限正确分离后的 Deployment Credential 或签名私钥，也不能写入权限正确限制的启动器二进制或官方验证公钥）
- 在其权限范围内尝试提前 reap 子进程、设置 `SIGCHLD=SIG_IGN` 或 `SA_NOCLDWAIT`（这只对攻击者自己的进程有意义；不能改写受权限保护的官方启动器的信号处理，除非已取得启动器进程控制权）

攻击者不被默认假设已经拥有：

- Trusted Deployment Control Principal 的 OS 启动权限
- 读取 Deployment Credential 或 Authority 签名私钥的文件或凭据目录权限
- 替换官方启动器二进制或官方验证公钥的写权限
- 伪造内核提供的 `SO_PEERCRED` 创建时凭据，或伪造 `SCM_CREDENTIALS` 发送时凭据中的 UID / GID / PID 字段（这需要内核被攻破，或具备相应特权，例如指定他人凭据所需的 capability）

若攻击者已经具备部署权限、能读写官方验证公钥或签名私钥、或能伪造内核凭据，则属于第 4.4 节的信任根失陷或超出本模型的内核失陷，而不是普通应用攻击。

### 2.3 安全目标

1. 只有 Trusted Deployment Control Principal 授权的启动实例能建立正式生产身份与 Production Runtime。
2. 普通应用无法伪造、取得、抢先消费或重放 Bootstrap Authority，也无法伪造或重放 COMMIT。
3. 首次装配不通过公开 API 完成。
4. 同一进程只有一份 Canonical Process Trust 状态；第二实例 fail-closed。
5. 失败路径全部 fail-closed，且不削弱 R5-A 与 R5-B-R2 已审查边界。
6. 启动器验证的是消息发送时的真实发送方进程实例，而不是 FD 创建者，也不是单纯持有该 FD 的任意进程。
7. 子进程验证的是“这一帧由原始启动器进程实例在发送时发出并正确签名”，而不是“对端 socket 在创建时属于某个 UID”，也不是“发送时 PID 在数值上等于创建时 PID”。
8. 在 COMMIT 被合法接受之前，不得建立 Production Identity，不得对生产开放 Runtime，不得产生必须推迟的持久化副作用。
9. 协议不得把一次性存活观察写成未来持续存活保证。

---

## 3. 信任主体与授权根

### 3.1 主体区分

| 主体 | 是否信任根 | 可否铸造 Authority | 说明 |
|---|---|---|---|
| Trusted Deployment Control Principal | 是。唯一授权根的拥有者 | 通过其控制的 Supervisor / 启动器间接铸造 | 拥有安装、配置与启动生产 CogniWeave 服务的 OS / 部署权限的主体：unit 文件所有者、Deployment Supervisor 操作账户、或拥有启动器二进制与凭据目录的服务账户 |
| Service Manager / Deployment Supervisor | 部署控制面，不是 SDK 内部主体 | 按设计铸造或把 Deployment Credential 交给官方启动器 | `systemd`、容器编排的入口控制器、或等价 Supervisor。它把官方启动器写为 `ExecStart` / `ENTRYPOINT` |
| 官方 CogniWeave 启动程序（Trusted Host Launcher） | 被授权的铸造程序，其可信性来自上一行的 OS 权限，而不是“官方”二字 | 是，且仅当由 Supervisor 启动并成功取得 Deployment Credential | 单独安装、权限受限的特权启动程序，不是可被任意用户当作铸造入口的 npm bin。它签发 AUTHORITY 与 COMMIT，验证 HELLO / ACK / ASSEMBLY_READY 的发送方与进程实例 |
| 官方 `cogniweave` CLI / `bin/cogniweave.mjs` | 否 | 否 | 薄包装。不得自行成为信任根。不得仅因被执行而签发 Authority 或 COMMIT |
| 官方启动入口 `dist/official-start.js` | 否 | 否 | 仅按受控协议接收、验证、消费 Authority，完成装配准备，并仅在合法 COMMIT 被接受后进入生产激活 |
| 普通 Node.js 应用 | 否 | 否 | 不得铸造、消费首次装配所需 Authority，不得独立建立生产身份 |
| 普通 SDK 调用方 | 否 | 否 | 同上 |
| OpenBot 等集成宿主 | 否，除非它按本协议成为 Supervisor 启动的官方启动器，或 exec 官方受控启动器 | 不得自建例外 | 未来必须实现同一受控启动协议，或 exec 官方受控启动器。不得提供环境变量特权或调用方声明式例外 |
| Worker Thread / Child Process | 否 | 否 | 不得自行取得，不得继承主实例 Authority，不得独立建立 |

不得将“使用官方 CLI”直接等同于“具有生产授权”。

### 3.2 授权根是什么，不是什么

授权根是：Trusted Deployment Control Principal 对生产服务启动权的 OS / 部署权限控制，具体落实为：

- 谁能安装并写保护官方启动器二进制、Authority 签名私钥与官方验证公钥；
- 谁能编写并启用 Supervisor 清单，把该启动器指定为唯一生产入口；
- 谁能创建并只向该启动器交付 Deployment Credential。

授权根不是：npm 包里的 `bin` 字段、公开函数、冻结环境变量、模块私有快照、“进程是由 node 执行的某个官方文件名启动的”这一自我声明、PID 相等、继承 FD 的存在、`socketpair()` 创建时记录的 `SO_PEERCRED` 本身，或一次成功的签名验证本身。

### 3.3 当前实现与该授权根的差距

对照实现代码 tip `42a387a`（工作区 HEAD `e36d7aa` 只在其上新增第三轮与第四轮设计文档，不改变该实现差距）：仓库中不存在权限分离的官方启动器，也不存在 Deployment Credential 协议、最终提交协议或 `SOCK_SEQPACKET` 握手。`bin/cogniweave.mjs` 只是检测 `dist/cli.js` 后动态 import 并调用公开的 `runCogniWeaveCli()`；生产 `serve` 再调用公开的 `bootstrapProductionTrustedRuntime()`，而后者调用 `applyOfficialProductionTrustEstablishment()`，在 `productionRequested === true` 且非 mixed 时直接把 snapshot 升级为正式生产身份。`COGNIWEAVE_BOOTSTRAP_AUTHORITY_ID` 只检查非空字符串。这与本设计不兼容，见第 17.3 节。

---

## 4. Launcher 部署与 OS 权限边界

### 4.1 为什么启动器可信（必须是权限故事）

官方生产启动器可信，当且仅当同时满足下列部署契约：

1. **单独安装且权限受限。** 启动器是独立于普通应用树的程序（例如由 root 或部署账户安装到 `/usr/lib/cogniweave/launcher` 或镜像内的固定路径），文件所有者不是应用运行用户，权限例如 `0750` 或更严，应用用户不可写。它不是“任意用户调用 npm bin 就能铸造”的入口。
2. **由 Supervisor 清单命名为唯一生产入口。** 生产 unit / 容器清单的 `ExecStart` 或 `ENTRYPOINT` 必须指向该启动器，而不是 `node app.js`、不是公开 `npx cogniweave`、也不是直接 `node dist/cli.js`。
3. **铸造必须取得 Deployment Credential，并只能由启动器使用签名私钥。** 例如 `systemd` `LoadCredential=` / `CREDENTIALS_DIRECTORY`、Supervisor 传入的匿名 FD，或仅启动器可打开的密钥文件。Deployment Credential 与签名私钥对应用用户不可读（文件权限、独立凭据目录、或仅在启动器 PID 的 FD 表中）。
4. **强制权限分离。** Node 应用必须以降权后的用户运行，该用户不能读取 Deployment Credential 或签名私钥，也不能替换启动器二进制或官方验证公钥。启动器在取得凭据、创建通道并 `exec` 官方启动入口时，将目标进程降为该应用用户。
5. **交付通道必须支持双向、发送时的内核凭据、明确的消息边界，以及两端进程实例绑定。** 锁定为：启动器在记录自身启动实例之后，创建匿名 `socketpair(AF_UNIX, SOCK_SEQPACKET)`（不得用普通 pipe 代替，因为 pipe 不能携带 `SCM_CREDENTIALS`；也不得用 `SOCK_STREAM` 代替，因为字节流不保留应用层消息边界）。主路径用 `clone3(CLONE_PIDFD)` 派生子进程并原子获得子进程 `pidfd`。官方启动路径与启动器按第 6 节完成含最终提交的双向握手。子进程用发送时 `SCM_CREDENTIALS`、启动器 `pidfd`、强制 `launcher_starttime` 与官方验证公钥验证 AUTHORITY / COMMIT 来自原始启动器实例。启动器用发送时 `SCM_CREDENTIALS` 与子进程 `pidfd` 绑定的进程实例验证 HELLO / ACK / ASSEMBLY_READY 来自本次子进程，不得使用 `SO_PEERCRED` 作为该证明。普通应用自建 socketpair 时，既没有合法封印，其发送时凭据也不是官方启动器进程实例；创建时 `SO_PEERCRED` 只能反映该应用自己。必须被拒绝。

同一 UID 部署（应用代码能够读取 Deployment Credential 或签名私钥，或能够改写启动器或验证公钥）是信任根的错误配置。SDK 仍然拒绝公开 API 首次装配，但不能完整防御把部署主体机密交给应用代码的部署。该条件必须写进部署契约；官方启动路径在无法取得真实 Supervisor 交付凭据时 fail-closed。在同一 UID 下，`SCM_CREDENTIALS.uid` 与 `SO_PEERCRED.uid` 都不能区分启动器与应用，签名与 `pidfd` / `starttime` 绑定仍然有意义，但若 Deployment Credential 或签名私钥同时可读，则属于部署契约失败。

### 4.2 谁做什么

| 问题 | 答案 |
|---|---|
| 谁安装、配置和控制 Launcher？ | Trusted Deployment Control Principal。通过受控镜像、配置管理或包安装把启动器放到写保护路径，安装官方验证公钥与签名私钥，并维护 Supervisor 清单。 |
| 谁拥有启动生产服务的 OS / 部署权限？ | 同一主体及其被授权的 Supervisor（例如能够 `systemctl start` 该 unit、能够滚动该生产 Deployment 的账户）。普通应用用户没有该权限。 |
| 哪个主体可以创建并交付 Authority，以及发送最终 COMMIT？ | 仅由 Supervisor 启动、并成功取得 Deployment Credential 的官方启动器。 |
| 普通应用能否调用相同铸造入口？ | 不能。npm bin / 公开 CLI / 公开 SDK API 都不是铸造入口。应用用户即使执行启动器二进制，若无法读取 Deployment Credential，必须失败。即使它自建通道并 exec 官方启动入口，也无法产生合法封印，也无法让官方路径把该应用进程误认为受控启动器。 |
| 普通用户或普通进程能否伪造 Launcher 身份？ | 不能仅凭 exec 公开 CLI、自建 pipe/socketpair、或持有一个复制的 FD 伪造。在权限分离正确的前提下，要让子进程接受 AUTHORITY 或 COMMIT，攻击者必须在发送时以原始启动器进程实例发出该帧，并使用签名私钥产生可通过官方验证公钥校验的封印。这已经超出普通应用攻击者能力。伪造内核凭据字段属于内核失陷，见第 17.5 节。 |
| Launcher 被错误配置、权限不足或遭到替换时如何失败？ | 官方启动路径拿不到真实 Supervisor 交付的、可通过官方验证公钥校验的 AUTHORITY / COMMIT，或发送时凭据、启动器进程实例绑定不匹配，必须拒绝生产建立。若替换者已经拥有写启动器与启动服务的权限，见 4.4。 |

### 4.3 推荐部署形态

- **systemd：** unit 以特权或专用 `cogniweave-launcher` 用户启动启动器；`LoadCredential=` 注入部署凭据与签名私钥材料；`User=` / `Group=` 仅作用于被降权的应用进程，或由启动器自行降权；`NoNewPrivileges=`、只读挂载与不可变镜像为推荐加固。
- **容器：** `ENTRYPOINT` 为官方启动器；Deployment Credential 与签名私钥通过编排系统的密钥挂载（仅启动器可写/可读的路径）注入；应用进程以非 root、非密钥所有者用户运行。
- **OpenBot 宿主：** 见第 12 节，必须走同一 Supervisor 协议或 exec 官方启动器，不得用环境变量开例外。
- **PID 命名空间：** 本协议要求启动器与本次官方子进程处于同一 PID 命名空间，以便 `SCM_CREDENTIALS.pid`、`pidfd` 与 `/proc/<pid>/stat` 指向同一套进程标识。跨 PID 命名空间派生官方子进程不是本轮支持的生产建立路径；若未来需要，必须单独设计。
- **内核：** 本协议的最低内核要求见第 5.7 节。不满足时该平台不得声称支持本设计下的生产身份建立。

### 4.4 信任根失陷与必须拒绝

| 情形 | 分类 | 安全结果 |
|---|---|---|
| 普通应用自行启动官方 CLI | 必须拒绝 | 公开 CLI 不得铸造；无 Supervisor 通道与合法双向握手及最终提交则不得建立生产身份 |
| 普通应用自行创建 pipe/socketpair | 必须拒绝 | 自建通道没有合法封印；发送时 `SCM_CREDENTIALS` 不是官方启动器实例；创建时 `SO_PEERCRED` 只反映该应用自己。官方路径必须 fail-closed |
| 普通应用将协议 FD 转交给另一进程 | 必须拒绝 | 另一进程发送 HELLO / ACK / ASSEMBLY_READY 时，`SCM_CREDENTIALS` 是那一进程，与启动器 `pidfd` 绑定的子进程实例不一致；即使它读到已发送的合法 AUTHORITY 或 COMMIT，`S` 也绑定原启动实例，不得在另一进程消费或激活 |
| 普通应用伪造启动参数或环境变量 | 必须拒绝 | env / argv 只是声明，不是 Authority |
| 未授权进程执行官方 bin | 必须拒绝 | 与第一行相同，执行官方 bin 本身不构成授权 |
| 重放 ACK 或 COMMIT，或跨 nonce / 跨启动实例重放 | 必须拒绝 | 状态机、`nonce`、`authority_id` 与 `S` 绑定必须拒绝；签名成功也不构成另一次激活 |
| Launcher 被非授权主体替换 | 信任根失陷 | 若替换者同时拥有生产启动权，SDK 无法在库内部证明二进制真伪。应使用不可变镜像与文件完整性（只读挂载、包校验、签名镜像）。官方启动路径在无法取得真实 Supervisor 凭据或官方验证公钥校验失败时仍须 fail-closed |
| Launcher 的 Deployment Credential 或签名私钥泄漏给同时拥有启动权限的一方 | 信任根失陷 | 持有凭据且能启动启动器的主体已经等价于部署控制者。SDK 不能防御该失陷，但公开 API 仍不得自行首次装配 |
| 同一 UID 部署导致应用可读凭据或私钥 | 错误配置 / 部分失陷 | 公开 API 仍拒绝首次装配；基于 UID 的 `SO_PEERCRED` / `SCM_CREDENTIALS.uid` 区分失效。必须在部署契约中禁止，并在评审与运维检查中视为不合规 |
| 内核级伪造 `SO_PEERCRED` 或 `SCM_CREDENTIALS` | 超出本模型 / 信任根 | 需要攻破内核或持有相应特权。SDK 不能在用户态防御内核失陷 |

---

## 5. Linux Peer Credential、传输与进程实例原语

本节的机制**不得相互替代**。每项都写明：由哪一方调用、在哪个时间点采集凭据、验证哪些字段、哪些字段由内核提供、哪些由应用协议提供、能拒绝哪些攻击、哪些残余仍属于部署信任根或内核失陷范围。

本设计的目标平台是 Linux。若某平台不能提供与本节等价的、不可相互替代的原语，该平台不得声称支持生产身份建立。能力不可用时必须明确拒绝或走本节写明的安全 fallback，**不得静默降级为仅 PID 检查**，也不得静默降级为 `SOCK_STREAM`。

### 5.1 `SO_PEERCRED`（`getsockopt`）

- **内核语义。** 对已连接的 `AF_UNIX` socket，`getsockopt(..., SOL_SOCKET, SO_PEERCRED, ...)` 返回 `struct ucred { pid, uid, gid }`。这些字段是内核在 **`connect(2)` 或 `socketpair(2)` 创建时**记录的对端凭据，而不是“当前正在使用该 FD 的进程”的凭据，也不是“最近一次 send 的发送方”的凭据。其中的 `uid` / `gid` 同样反映创建时的凭据，不得把它写成当前 effective UID/GID。
- **对 `socketpair()` 的关键事实。** `socketpair()` 的两端在创建进程中同时被创建且已经处于连接状态。因此两端记录的对端凭据都是**创建者**（通常是启动器）在创建那一刻的 pid/uid/gid。随后的 `clone3` / `fork` / `exec` / 降权 **不会**把 `SO_PEERCRED` 更新为继承该 FD 的子进程当前身份，也不会更新为启动器此后的新进程实例。启动器在自己的一端调用 `SO_PEERCRED`，看到的仍然是创建时的对端，也就是它自己，而不是子进程。
- **由哪一方调用、何时采集。** 任何持有该 socket FD 的进程都可以在之后任意时刻调用。采集到的值反映的是创建/连接时的记录，不是调用时刻的对端身份。
- **内核提供的字段。** `pid`、`uid`、`gid`。没有应用协议字段。
- **允许的用法。** 子进程可以把 `SO_PEERCRED` 用作**次要检查**：该 socketpair 是由预期的启动器 UID、以及创建时的启动器 PID 建立的。它不能证明谁发送了当前这一帧，不能证明发送者仍是原始启动器进程实例，不能单独作为接受 AUTHORITY 或 COMMIT 的充分条件，更不能替代 `SCM_CREDENTIALS`、启动器 `pidfd` 或强制的 `launcher_starttime`。
- **禁止的用法。** 启动器不得使用 `SO_PEERCRED` 证明“现在使用该继承 FD 的进程是本次目标子进程”。子进程不得使用 `SCM_CREDENTIALS.pid == SO_PEERCRED.pid` 证明“当前帧来自原始启动器实例”。任何把该选项写成启动器验证子进程、或子进程验证启动器实例之充分依据的实现或文档，都应在审查中被拒绝。
- **能拒绝的攻击。** 在权限分离正确（启动器 UID ≠ 应用 UID）时，普通应用自建 socketpair 再 exec 官方启动入口，子进程的次要检查会看到创建者是应用 UID，从而拒绝。这只是一层辅助拒绝，不是完整证明。
- **不能单独拒绝的攻击。** 持有从真实启动器创建的 socketpair 上被复制或转交的 FD 的其他进程：`SO_PEERCRED` 仍然显示启动器为创建者。启动器退出后 PID 被新进程重用时，新进程发送帧的 `SCM_CREDENTIALS.pid` 可能在数值上等于创建时记录的 `SO_PEERCRED.pid`。因此“两个 PID 字段相等”不能解决启动器实例绑定。
- **残余范围。** 伪造该内核记录需要内核被攻破或具备相应特权，属于超出本模型的信任根 / 内核失陷。同一 UID 部署下，创建者 UID 与应用 UID 相同，本检查失去区分力。

### 5.2 `SCM_CREDENTIALS`（`sendmsg` / `recvmsg`，并启用 `SO_PASSCRED`）

- **内核语义。** 接收方对 socket 设置 `SO_PASSCRED` 后，内核在**发送时刻**把发送进程的 `struct ucred { pid, uid, gid }` 作为控制消息附着到该次 `recvmsg`。字段反映的是实际调用 `sendmsg` / 等价发送接口的那个进程，而不是 FD 的创建者，也不是仅仅持有该 FD 的某个其他进程。
- **real UID/GID，不是 effective UID/GID。** 默认情况下，`SCM_CREDENTIALS` 携带的是发送进程的 **real UID 与 real GID**，不是 effective UID/GID，也不是 saved-set UID/GID。文档与实现都不得笼统地把这些字段写成 eUID/eGID。若发送者是特权进程并显式在控制消息中填入自选的 `ucred`，内核才可能按特权规则接受非自身凭据，见第 5.6 节。本协议要求官方启动器与子进程都不得依赖“自行填写的凭据字段”；接收方必须以内核附着的真实发送者凭据为准。
- **由哪一方调用、何时采集。** 启动器在接收任何子进程帧之前，对其启动器端 FD 设置 `SO_PASSCRED`，并用 `getsockopt` 确认已启用，然后在每次 `recvmsg` 时读取控制消息。子进程在接收任何启动器帧之前，对其子进程端 FD 设置 `SO_PASSCRED`，同样确认已启用。双方在发送自己的帧时使用 `sendmsg`。未特权进程不能把这些字段伪造成其他 UID。
- **内核提供的字段。** 该次发送的 `pid`、real `uid`、real `gid`。应用协议载荷（HELLO、AUTHORITY、ACK、ASSEMBLY_READY、COMMIT 中的 `boot_id`、`starttime`、inode、nonce、`authority_id`、入口 URL 等）不是内核凭据，必须另行校验。
- **允许的用法。** 这是证明“谁实际发送了这一帧”的机制。启动器必须用它验证 HELLO、ACK、ASSEMBLY_READY 的发送方。子进程必须用它验证 AUTHORITY 与 COMMIT 的发送方。
- **与持有 FD 的关系。** 持有被 `dup` 或 `SCM_RIGHTS` 转交的 FD 不是身份。若另一进程在该 FD 上发送，`SCM_CREDENTIALS` 反映那一进程，对端必须拒绝。
- **能拒绝的攻击。** 普通应用在自建或转交的 FD 上伪造握手；无关进程持有复制 FD 后发送 HELLO / ACK / ASSEMBLY_READY / 伪 COMMIT；把合法帧字节改由另一进程重新发送（新一次发送的内核凭据是那一进程）。
- **不能单独完成的事项。** `SCM_CREDENTIALS.pid` 仍只是一个 PID 提示，必须与对应端的 `pidfd` 以及强制的 `boot_id` + `starttime` 一起绑定到进程实例，以对抗 PID 重用。它不能代替签名，也不能代替启动实例 `S` 的应用协议绑定。它证明的是**进程**在发送，不能单独证明该进程内尚未被恶意 preload 抢先执行——后者由 ADR-BA-08 的 exec 边界清理与“官方启动路径先于普通模块完成装配准备”来覆盖。同一进程内的代码共享同一组发送时凭据。它也不证明该进程在发送之后仍然存活。
- **残余范围。** 伪造发送时内核凭据需要内核失陷或相应特权。同一 UID 下 `uid` 字段不能区分启动器与应用，必须依赖封印与进程实例绑定。若 Supervisor 允许恶意 preload 在官方启动路径之前于同一子进程内运行，则该 preload 的发送凭据与目标子进程相同，属于部署控制面扩大信任根，见 ADR-BA-08 与第 17.5 节。

### 5.3 子进程 `pidfd`

- **内核语义。** `pidfd` 指向**那个进程实例**（其 task），而不是一个可被回收的 PID 数字。原进程退出后，即使其 PID 被新进程重用，原 `pidfd` 仍指向已退出的那个实例，不会静默转向新进程。
- **由哪一方获得、何时获得。** 仅启动器获得子进程 `pidfd`。主路径必须使用 `clone3(CLONE_PIDFD)`，使 `pidfd` 与子进程创建原子完成，从而不存在 `fork` 与 `pidfd_open` 之间的 PID 重用窗口。fallback 与回收前提见第 5.8 节。启动器在整个握手期间（直到协议进入终态）持有该 `pidfd`，并用它解析“当前这次派生的子进程”而不是“某个等于某数字的 PID”。
- **验证哪些字段。** 启动器在收到 HELLO、ACK、ASSEMBLY_READY 时，必须通过该 `pidfd` 解析子进程当前 PID（优先使用内核提供的 pidfd 信息接口，例如 `PIDFD_GET_INFO`（若可用），否则使用 `/proc/self/fdinfo/<pidfd>` 中与该 pidfd 绑定的 `Pid` 字段，或同等的、不会因 PID 重用而转向其他实例的内核映射），并要求 `SCM_CREDENTIALS.pid` 等于该 PID。同时要求该进程仍是 pidfd 指向的活实例。启动器在握手期间对子进程的“是否仍在运行”观察必须使用 `poll` / `ppoll`（或等价 epoll），规则与第 5.4.1 节相同：`POLLIN` 表示子进程已成为 zombie，`POLLHUP` 表示已被 reap，任一情形在线性化前都必须失败关闭。`waitid(P_PIDFD, …)` 是启动器对其**子进程**的合法 wait/reap 接口，只用于协议终态后的回收或测试监督者确认退出，不得在握手中途当作可互换的存活证明去替代 `poll`，也不得在尚未决定回收时无意中 reap。`pidfd_send_signal(..., 0)` 不得作为充分的“仍在执行”证明。其 `/proc/<pid>/stat` 的 `starttime` 与 `/proc/sys/kernel/random/boot_id` 与创建时记录值一致。一次存活性检查只证明检查那一刻尚未退出，不得被写成覆盖到下一次消息或未来窗口的持续存活保证。
- **内核提供与应用提供。** `pidfd` 本身及其映射出的 PID / 存活性由内核提供。`boot_id`、`starttime` 来自 `/proc` 或 `PIDFD_GET_INFO`，由启动器在子进程创建后读取并在协议中比对；它们不是 `pidfd` 的替代品，也不是发送者身份。
- **允许的用法。** 把子进程消息中的 PID 提示和 `SCM_CREDENTIALS.pid` 绑定到创建时的那个进程实例。
- **禁止的用法。** `pidfd` 不是 `SCM_CREDENTIALS` 的替代品：它不证明谁发送了当前消息。也不得只比较 PID 数字而不通过 pidfd 解析实例。在内核前提未满足时，不得声称 PID 与 pidfd 已可靠绑定。
- **能拒绝的攻击。** PID 重用后，新进程使用相同 PID 提示发送 HELLO 或 ASSEMBLY_READY；原目标子进程已退出后的冒充。
- **残余范围。** 不能在用户态防御内核失陷。本轮要求启动器与子进程共享 PID 命名空间，见 4.3。

### 5.4 启动器 `pidfd`

- **机制。** 启动器在创建 `socketpair` 之前（与记录自身 `launcher_starttime` 的同一准备阶段）对自身调用 `pidfd_open(getpid(), 0)`，得到指向启动器当前进程实例的 `pidfd`。该 `pidfd` 与 Commit Authority `memfd` 随 AUTHORITY 帧通过 `SCM_RIGHTS` 按固定顺序一起传递给子进程，且恰好传递这两个 FD。COMMIT 不再重复传递 FD；子进程在握手终态之前一直持有该 `pidfd` 与该映射。
- **信任边界。** 收到一个 `pidfd` 不是发送者身份，也不是部署授权。子进程必须在同一条 `SOCK_SEQPACKET` 消息中同时得到：内核附着的 `SCM_CREDENTIALS`、恰好一个经 `SCM_RIGHTS` 传来的 `pidfd`、以及可通过官方验证公钥校验的 AUTHORITY 封印。然后必须验证：该 FD 确实是 `pidfd`（通过 `fdinfo` 的 `Pid:` 字段或等价的 pidfd 识别方式，识别失败则拒绝）；`SCM_CREDENTIALS.pid` 等于该 `pidfd` 解析出的 PID；该实例的 `starttime` 与 `boot_id` 等于封印中的 `launcher_starttime` 与 `boot_id`；real UID/GID 等于封印中的 `launcher_uid` / `launcher_gid`，并等于部署安装的预期启动器 UID/GID。任一失败都要关闭该 FD，进入 ABORTED。
- **允许的用法。** 仅用于把后续 AUTHORITY / COMMIT 的发送时 PID 绑定到原始启动器进程实例，以及在每次相关验证时观察该实例在**这一刻**是否仍是原来的、并且仍然存活的 task。对 COMMIT，第 6.7.2 节要求在接收与帧验证阶段按第 5.4.1 节用 `poll` / `ppoll` 观察该 `pidfd` 在**该次调用返回时**是否仍指向尚未成为 zombie、也尚未被 reap 的原实例。该观察只提供命题 L-verify，不得被写成命题 L-linearize，也不得与随后的本地存储合称跨进程原子操作。一次较早的存活观察不得缓存为后续接受条件。进入 `PRODUCTION_ACTIVE` 不得单独由这次 `poll` 完成，必须经过第 6.7.3 节方案 B 的提交权释放。
- **禁止的用法。** 子进程不得用该 `pidfd` 向启动器发送信号（包括 `pidfd_send_signal(pidfd, 0, …)` 作为 Production Authority 存活证明）、不得对启动器 `pidfd` 调用 `waitid(P_PIDFD, …)` 作为存活检测或激活条件、不得 `pidfd_getfd` 窃取启动器 FD、不得把它再传递给其他进程。启动器不得把任意其他进程的 `pidfd` 传给子进程。
- **生命周期。** 启动器在准备阶段打开并一直持有自己的一份；子进程在成功验证 AUTHORITY 后持有传到的那一份，直到进入 PRODUCTION_ACTIVE 或 ABORTED 后立即关闭。启动器在协议终态或退出时关闭自己的一份。
- **失败语义。** AUTHORITY 帧缺失 `SCM_RIGHTS`、收到多个 FD、`MSG_CTRUNC`、FD 不是 pidfd、或与封印的启动器实例字段不一致：fail-closed，不进入消费，不装配，不激活。COMMIT 接收或帧验证时，按第 5.4.1 节 `poll` 观察到 `POLLIN`、`POLLHUP`、`POLLERR`、无效 FD、系统调用失败或任何歧义：拒绝 COMMIT 帧作为充分条件，进入 `ABORTED`（若方案 B 线性化尚未发生）。不得用缓存 PID、历史 `starttime`、退出状态、`waitid` 结果、signal 0 成功或日志替代该失败语义。若方案 B 线性化已经发生，随后的 `poll` 死亡观察不撤销已激活 Runtime。
- **残余。** Linux 6.5+ 的 `SO_PASSPIDFD` / `SCM_PIDFD` 可在未来作为每条消息自动附着发送者 `pidfd` 的增强，但不作为本轮最低内核要求，也不得替代本节的显式传递与封印对照，也不得替代第 6.7.3 节的提交权对象。

#### 5.4.1 启动器 `pidfd` 的强制观察方式与事件语义（第六轮 P0-02）

**强制规则。** 凡 Child 为 Production Authority、COMMIT 有效性或 fail-closed 决策而观察启动器 `pidfd` 时，必须且只能使用 `poll(2)` 或 `ppoll(2)`（或语义等价的 `epoll(7)`，若实现选用 epoll，必须实现与下表相同的事件到协议动作映射）。禁止把 `waitid(P_PIDFD, …)` 或 `pidfd_send_signal(pidfd, 0, …)` 的返回值当作启动器仍在执行、或当作可以接受 COMMIT / 释放或观察提交权的依据。

**权威语义（必须按手册理解，不得仅凭经验）。**

- `pidfd_open(2)`（Linux man-pages 6.19）：PID 文件描述符可用 `poll(2)`、`select(2)`、`epoll(7)` 监视。“When the task that it refers to terminates and becomes a zombie, these interfaces indicate the file descriptor as readable (`EPOLLIN`). When the task is reaped, these interfaces produce a hangup event (`EPOLLHUP`).” 当前实现中，对该 fd 调用 `read(2)` 会以 `EINVAL` 失败，因此“可读”只是一个 poll 事件，并不表示有字节可取。对未使用 `PIDFD_THREAD` 的进程级 pidfd，变为可读的条件是线程组中最后一个线程退出。
- 同一页明确限制：`waitid(2)` 只在“该 PID 文件描述符指向**调用进程的子进程**”时可用。
- `wait(2)` 开篇规定：`wait` / `waitpid` / `waitid` “are used to wait for state changes in a **child of the calling process**”。`idtype == P_PIDFD` 的措辞是：“Wait for the **child** referred to by the PID file descriptor specified in `id`。” 错误 `ECHILD` 适用于“`idtype` 与 `id` 指定的进程不存在，或**不是调用进程的子进程**”。启动器是 Child 的父进程，不是 Child 的子进程。因此 Child 对启动器 `pidfd` 调用 `waitid(P_PIDFD, …)` 不是通用存活检测，适用性不足，本协议禁止将该调用路径作为权威观察。
- `pidfd_send_signal(2)` 的 `ESRCH` 定义为：“The target process does not exist (i.e., it has terminated and **been waited on**).” `kill(2)` 在 `sig == 0` 时“no signal is sent, but existence and permission checks are still performed”，并且其 `ESRCH` 注释明确：“Note that an existing process might be a **zombie**, a process that has terminated execution, but has not yet been `wait(2)`ed for.” 因此 signal 0 成功只说明目标仍作为任务存在且调用者有权发信号，**包括它可能已经终止执行、正处于 zombie、尚未被 reap**。这不是“仍在主动执行”的充分证明，不得作为 Production Authority 存活依据。
- `poll(2)`：`revents` 可包含请求的事件，以及 `POLLERR`、`POLLHUP`、`POLLNVAL`。这三位即使未在 `events` 中请求也可能被返回。`fd` 无效时出现 `POLLNVAL`。系统调用失败（返回 `-1`）与任何歧义组合一律失败关闭。

**协议事件表（Child 对启动器 `pidfd` 的 `poll` / `ppoll`）。** 推荐调用：`events = POLLIN`，超时按调用点选择（握手中的非阻塞检查使用超时 0；与提交权等待并行的监视使用与第 6.13 节剩余有效期一致的超时，且不得使用无界阻塞而无超时）。`ppoll` 可用于同时等待提交权 futex 之外的信号掩码，但本协议不把 `ppoll` 与互斥量解锁组合成一个内核原子操作。

| `poll`/`ppoll` 结果 | 内核可观察含义（按 `pidfd_open(2)` / `poll(2)`） | 协议解释的进程生命周期 | 协议动作 |
|---|---|---|---|
| 返回 `0`（超时，`revents == 0`） | 在这次调用返回时，尚未出现“已终止并成为 zombie”的可读事件，也尚未出现 reap hangup | **Running**（仍在执行，尚未成为 zombie） | 仅证明 **L-verify**：此次调用返回时启动器尚未退出。不得把该结果缓存为后续接受条件，不得与随后的本地存储合称“线性化时仍存活” |
| `revents` 含 `POLLIN`（或 epoll 的 `EPOLLIN`），不含必须失败的其它歧义错误 | 目标任务已终止并成为 zombie | **Zombie，尚未被 reap** | 失败关闭。启动器已不再执行。不得把 zombie 当作存活。进入 `ABORTED`（若尚未线性化）；若已完成方案 B 线性化，见第 6.8、6.9.1 节，此次观察不撤销已激活 Runtime |
| `revents` 含 `POLLHUP`（或 `EPOLLHUP`） | 目标任务已被 reap | **Already reaped**；该 `pidfd` 是 stale 实例引用，不会转向新 PID | 失败关闭（尚未线性化时）。stale `pidfd` 不得当作存活证明。不得用缓存 PID / 历史 `starttime` 代替 |
| `revents` 含 `POLLERR` | 错误条件（`poll(2)` 规定该位可在未请求时出现）。`pidfd_open(2)` 未为 Production Authority 定义可忽略的 `POLLERR` 语义 | **歧义** | 失败关闭。不得猜测“可能仍存活” |
| `revents` 含 `POLLNVAL`，或 `fd < 0`，或该描述符已关闭 / 不是 pidfd | 无效 FD | **不可观察** | 失败关闭 |
| 返回 `-1`，`errno` 为 `EINTR` | 调用被信号中断 | 未完成观察 | 允许在同一超时预算内重试；超出预算或无法再次观察则失败关闭 |
| 返回 `-1`，其它 `errno`（含 `EFAULT`、`ENOMEM` 等） | 系统调用失败 | **不可观察 / 歧义** | 失败关闭 |
| `POLLIN` 与 `POLLHUP` 同时出现 | 目标已退出且已被 reap，或两个事件在一次返回中合并 | 至少已经终止；可能已被 reap | 失败关闭（尚未线性化时）。不得挑一个“较乐观”的位解释为存活 |
| 任何未在本表给出明确“允许继续”含义的组合 | 未规范 | **歧义** | 失败关闭 |

**运行、zombie 与已 reap 的区分（锁定）。**

1. **Running：** 零超时 `poll` 返回 0。这是 L-verify，不是 L-linearize。
2. **Zombie：** `POLLIN`。任务已终止执行，等待被 reap。对 Production Authority 而言这就是“启动器已退出”，必须拒绝尚未完成的提交。
3. **Already reaped：** `POLLHUP`。pidfd 仍指向原来的已死亡实例，不会因为 PID 数字被复用而指向新进程（`pidfd_open(2)` 的实例绑定语义）。必须拒绝把该 fd 当作存活证明。

**被禁止或限定的接口。**

| 接口 | 本协议中的地位 | 理由 |
|---|---|---|
| Child 对启动器 `pidfd` 使用 `poll` / `ppoll`（或等价 epoll） | **唯一允许的 Production Authority 存活观察** | 见上表与 `pidfd_open(2)` |
| Child 对启动器 `pidfd` 使用 `waitid(P_PIDFD, …)`，无论是否 `WNOHANG` | **禁止作为存活检测，也禁止作为激活条件** | `wait(2)` / `pidfd_open(2)` 将该接口限制为等待调用者之**子进程**。启动器不是 Child 的子进程。该路径必须失败关闭（DT-06-D） |
| 启动器对其子进程 `pidfd` 使用 `waitid(P_PIDFD, …)` | **允许，且仅用于 wait / reap 与测试监督者确认退出** | 这才是该接口的适用对象。不得在握手中途把 `WEXITED` 当成“随便看一眼是否还活着”的手段而不理解它会 reap。握手期间启动器对子进程的“是否仍在运行”观察同样应使用 `poll` / `ppoll`；`waitid` 留到协议终态后的回收，或测试监督者在释放下一屏障前确认某进程已退出 |
| `pidfd_send_signal(pidfd, 0, …)` 或 `kill(pid, 0)` | **禁止作为 Production Authority 存活证明** | signal 0 成功可与 zombie 并存（`kill(2)`）；`pidfd_send_signal(2)` 的 `ESRCH` 以“已终止并已被 wait”为条件。若在诊断日志中保留，必须标明“存在性 / 权限探测，非执行中证明，非激活条件”。该路径不得获得 Production Authority（DT-06-E） |
| 对 pidfd 的 `read(2)` | 不是观察手段 | `pidfd_open(2)`：当前实现返回 `EINVAL` |
| 通过打开 `/proc/<pid>` 得到的所谓 pidfd | 不得替代本协议的 `pidfd_open` / `CLONE_PIDFD` | `pidfd_open(2)` 注明：打开 `/proc/pid` 得到的描述符不可 poll，也不能用 `waitid(2)` 等待 |

一次较早的 `poll` 返回 0，不得被缓存为后续接受 COMMIT、释放或观察提交权的条件。`poll` 永远不能单独把协议状态推进到 `PRODUCTION_ACTIVE`。

### 5.11 Linux 内核原语适用边界与方案 B 候选分析（第六轮 P0-01）

本节回答：是否存在一种被文档记载的 Linux 原语，能够把“启动器仍然活着”与“允许进入 `PRODUCTION_ACTIVE`”绑定在**同一次内核原子操作**中。结论必须引用手册或内核文档。不得从“经验上窗口很小”推出“已经没有窗口”。

#### 5.11.1 被否决：`pidfd poll` + Child 本地 CAS

`poll(2)` 返回之后，控制回到用户态；随后的用户态存储（即使在同一函数的下一行，即使使用 C++ / Rust / JS 原子或模块私有临界区）是另一次操作。在这两次操作之间，被观察的启动器可以退出、成为 zombie、被 reap。`pidfd_open(2)` 只定义 poll 事件，不定义“poll 返回 0 则在调用者下一条存储指令执行时目标仍存活”。**本组合不得被描述为跨进程原子操作。** 第五轮把第二次检查移到本地切换前一行，只缩短窗口，不消除窗口。这正是 P0-01 指出的缺陷。方案 A 若把该窗口定义为可接受，则降低既定 fail-closed 语义，故方案 A 不适用。

#### 5.11.2 被否决：`waitid(P_PIDFD)` 作为 Child 侧绑定

`wait(2)` 与 `pidfd_open(2)` 把 `waitid(P_PIDFD)` 限制在调用者的子进程上。Child 不是启动器的父进程。即使忽略该限制、把它当成“等待退出”，它也只是在等待状态变化，而不是“确认仍在运行并在同一系统调用中完成 Child 状态转换”。`WNOHANG` 只是非阻塞查询，仍不与 Child 本地存储原子绑定。否决为方案 B 线性化原语，也否决为 Child 对启动器的存活证明（第 5.4.1 节）。

#### 5.11.3 被否决：`pidfd_send_signal(..., 0)` 作为“仍在执行”且与状态转换原子绑定

`pidfd_send_signal(2)` / `kill(2)` 的 signal 0 是存在性与权限检查。成功可与 zombie 并存；`ESRCH` 出现在“已终止并已被 wait/reap”之后。即使成功，返回之后到本地存储之间仍有窗口。否决为充分的执行中证明，否决为方案 B 线性化原语，否决为 Production Authority 依据。

#### 5.11.4 被否决：`pidfd_getfd(2)`

`pidfd_getfd(2)` 从目标进程复制一个 FD，受 `PTRACE_MODE_ATTACH_REALCREDS` 约束。其 `ESRCH` 同样定义为“目标已终止并已被 wait”。因此对 zombie 目标，该调用并不必然失败；它不是“仍在执行”的证明。成功之后仍需另一次用户态操作才能改变协议状态，不构成与 `PRODUCTION_ACTIVE` 的内核原子绑定。本协议已禁止 Child 用启动器 `pidfd` 去 `pidfd_getfd` 窃取启动器 FD（第 5.4 节）。否决。

#### 5.11.5 被否决：`process_vm_writev(2)` 由启动器写入 Child 状态字

该调用由活着的启动器在一次系统调用中写入 Child 地址空间，表面上接近“启动器活着时完成线性化”。否决作为本架构的正式原语，理由是文档化的适用边界与本协议实现形态不兼容：权限模型等价于 ptrace attach（受 Yama `ptrace_scope` 等部署限制）；写入目标若是 V8 / Node.js 堆上的 JS 状态字，则地址、隐藏类与 GC 都使其不能成为稳定的线性化点；若改为写入双方约定的共享页，则该写本身只是一次共享内存存储，并不提供与死亡可区分的提交语义，Child 也可以自行写入同一页（自我铸造）。本协议不把 ptrace 级写入当作生产提交权机制。

#### 5.11.6 被否决：普通文件锁、OFD 锁与租约（`fcntl(2)` / `flock(2)`）

进程关联的 POSIX 记录锁（`F_SETLK`）在进程退出时由内核释放；OFD 锁（`F_OFD_SETLK`）与打开文件描述（open file description）关联，在最后一个指向该描述的 FD 关闭时释放。若启动器把持有锁的 FD 通过 `SCM_RIGHTS` 交给 Child，OFD 锁可在启动器退出后仍然保持。更关键的是：对等待方而言，**所有权进程退出导致的自动释放，与所有者主动解锁，通常不可区分**。因此文件锁不能作为“干净提交 / 持有期间死亡”的分界。否决为方案 B 提交权原语。`F_GETLK` 后再本地存储同样不是原子绑定。

#### 5.11.7 被否决：单独使用 `SCM_RIGHTS` 一次性提交 FD

`SCM_RIGHTS` 随 `SOCK_SEQPACKET` 消息进入内核套接字队列后，发送者可以退出，接收者仍能取出该 FD。这与第五轮已经否定的“排队 COMMIT 在发送者死后仍被接受”是同一类窗口。否决为单独的线性化机制。方案 B 中的 `memfd` 可以经 `SCM_RIGHTS` **交付映射对象**，但交付本身不是线性化；线性化是其后对该映射内健壮互斥量的干净解锁。

#### 5.11.8 被否决：`PR_SET_PDEATHSIG`、socket `POLLHUP`、io_uring 链接

`PR_SET_PDEATHSIG` 不能与状态转换原子绑定：在 `prctl` 之前父进程已死、在清除该设置与进入激活之间父进程死亡、或在激活之后清除之前被杀死，都会破坏“线性化前死亡必须阻止、线性化后死亡不得撤销”的合取。对等 socket 的 `POLLHUP` / 排队数据可读，正是“发送者已死但消息仍在”的经典现象。io_uring 的 `IOSQE_IO_LINK` 只链接调用者自己的 SQE，不能把“对端进程仍存活”变成与本地存储不可分割的内核条件。否决。

#### 5.11.9 采纳：进程共享健壮互斥量（robust futex）作为方案 B 提交权原语

**原语与权威文档。**

- 用户接口：`pthread_mutexattr_setpshared(3)` 设为 `PTHREAD_PROCESS_SHARED`；`pthread_mutexattr_setrobust(3)` 设为 `PTHREAD_MUTEX_ROBUST`。后者规定：若所有者在未解锁时死亡，随后的 `pthread_mutex_lock(3)` **成功并返回 `EOWNERDEAD`**，表示“原所有者已不存在，互斥量处于不一致状态”。若新所有者在调用 `pthread_mutex_consistent(3)` 之前就解锁，随后的加锁将得到 `ENOTRECOVERABLE`。Linux 实现还注明：在进程共享健壮互斥量上，所有者若在未解锁时执行 `execve(2)`，等待者同样会收到 `EOWNERDEAD`。
- 内核机制：Documentation/locking/robust-futexes.rst 与 robust-futex-ABI.rst。线程通过 `set_robust_list(2)` 注册私有 robust list（glibc 在使用健壮互斥量时完成该注册）。在 `do_exit()` 时，内核不信任地遍历该 list，对仍由该线程持有的 futex 字设置 `#define FUTEX_OWNER_DIED 0x40000000`，若存在等待者则唤醒一个。`list_op_pending` 用于关闭“刚获得锁、尚未加入 list”的退出窗口。
- 共享对象载体：`memfd_create(2)` 创建匿名文件，双方 `mmap(..., MAP_SHARED)`。该 memfd 的 `st_dev` + `st_ino` 进入启动实例 `S` 与签名字段，防止拿另一个映射冒充本次提交权对象。

**为何这构成真正的跨进程提交关系，而不是形式上的保证。**

1. **启动器如何保留或释放提交权。** 启动器在创建 `socketpair` 之前（与打开自身 `pidfd` 的同一准备阶段）创建并映射 Commit Authority Object，初始化健壮、进程共享互斥量，并立即加锁。在成功解锁之前，提交权一直由启动器持有。只有在启动器已发送合法 COMMIT、并接收且验证 Child 的 `COMMIT_VERIFIED_READY` 之后，启动器才允许解锁。该解锁是提交权的释放，也是 `PRODUCTION_ACTIVE` 的唯一线性化操作。
2. **Child 如何证明自己取得了合法提交权观察。** Child 不得在 COMMIT 帧验证完成前对互斥量执行“当作激活条件的”加锁。验证完成后发送 `COMMIT_VERIFIED_READY`，再以带超时的 `pthread_mutex_clocklock`（时钟不得使用可回拨的 `CLOCK_REALTIME` 作为唯一依据；见第 6.13 节）尝试加锁。返回 0：观察到一次**干净释放**，协议已经在启动器活着时线性化。返回 `EOWNERDEAD` 或 `ENOTRECOVERABLE`：启动器在持有期间死亡或互斥量不可恢复，必须失败关闭；**禁止**调用 `pthread_mutex_consistent` 并把该结果当作合法提交。超时、无效映射、魔数不匹配或 inode 与 `S` 不符：失败关闭。
3. **死亡与干净释放可区分。** 这是文件锁所不具备、也是“排队套接字消息”所不具备的性质。已经退出的进程不能再执行成功的解锁；内核在持有期间退出时打上 `FUTEX_OWNER_DIED`，而不是伪装成一次干净解锁。
4. **它不是 poll+CAS。** 线性化操作是启动器的解锁，不是 Child 的 `poll` 返回，也不是 Child 的本地 CAS。Child 的本地 `PRODUCTION_ACTIVE` 记录发生在观察之后，属于第 1.8.1 节第 3 项覆盖的“线性化之后”阶段。

**明确不提供的保证。** 方案 B 不证明“Child 执行本地存储或对生产开放 Runtime 的那条指令上，启动器仍然存活”。那是命题 L-linearize 之后的事实 B，协议本来就不承诺（第 6.8 节）。方案 B 提供的是：`PRODUCTION_ACTIVE` 不能在启动器已经退出之后才被线性化。

**必须配套的失败关闭。** 内核 robust list 遍历在 list 被严重破坏、或互斥量映射在退出前已被解除的情况下，可能无法标记 `FUTEX_OWNER_DIED`（robust-futex-ABI.rst 警告：若用户代码未按 ABI 维护 list，未正确列入的锁在退出时不会被清理，等待者可能死锁）。因此：等待必须有超时；超时必须失败关闭；歧义必须失败关闭。这是方案 B 的残余风险，见第 17.5 节第 12 项，而不是改回方案 A 的理由。

**实现形态约束（获批后的实现任务，本轮不实现）。** 该互斥量必须由已注册 robust list 的原生代码操作（官方启动器原生辅助，以及 Child 侧小型原生绑定 / N-API 模块）。纯 JavaScript 不能正确维护 robust list。这与本协议已经要求的 `clone3(CLONE_PIDFD)`、`SOCK_SEQPACKET`、`SCM_CREDENTIALS` 一样，属于获批后必须提供的原生能力，不得因此降级到 poll+CAS。

**与已锁定传输的关系。** `SOCK_SEQPACKET`、CDE / COSE 签名、`SCM_CREDENTIALS` 仍然承担**认证载荷交付**。COMMIT 帧的签名与绑定验证仍然是必要条件，但**不再是充分的线性化**。没有干净的提交权释放，已验证的 COMMIT 帧（含排队帧）不得把协议推进到 `PRODUCTION_ACTIVE`。


### 5.5 `/proc` `starttime` 与 `boot_id`

- **语义。** `boot_id`（`/proc/sys/kernel/random/boot_id`）标识一次内核启动。`starttime` 是 `/proc/<pid>/stat` 中该进程自本次启动以来的启动时刻（解析时必须正确跳过 `comm` 字段中可能含空格与括号的部分，取标准 `starttime` 字段）。二者与 PID 提示一起，标识“某次启动上的某个进程实例”。
- **由哪一方调用、何时采集。** 启动器在创建 `socketpair` **之前**读取自身 `/proc/self/stat` 的 `starttime`、自身 real UID/GID、自身 PID 提示，以及系统 `boot_id`，并打开自身 `pidfd`。启动器在子进程创建之后、握手之前读取子进程的 `starttime` 与 PID 提示。子进程在发送 HELLO 前读取自己的 `/proc/self/stat` `starttime` 与 `boot_id`。双方在验证时比对。`launcher_starttime` 与 `child_starttime` 都是强制字段，不是可选项。
- **内核 / `/proc` 提供的字段。** `boot_id`、`starttime`。PID 只是辅助提示。应用协议把这些值放入 HELLO 与 `S`，但它们的权威来源是 `/proc`（或 `PIDFD_GET_INFO`）与启动器在创建时的记录，而不是调用方自声明。
- **允许的用法。** 作为启动实例标识 `S` 的组成部分，防止同一 PID 被新进程复用后复用旧绑定。
- **禁止的用法。** 不得替代内核发送时凭据，不得替代 `pidfd`，不得把 PID 本身当作安全身份，不得把单独的 `/proc` 查询当作消息发送者身份凭据。
- **能拒绝的攻击。** 相同 PID 提示但 `starttime` 不同的重放或冒充；跨 reboot 后 `boot_id` 变化导致旧 `starttime` 失去可比性时的旧帧重用。
- **残余范围。** `/proc` 的真实性依赖内核与正确的挂载。能任意改写自己看到的 `/proc` 或伪造内核地址空间的攻击者，超出本模型。

### 5.6 凭证模型、降权阶段与 capability 假设

**启动器。** 启动器在取得 Deployment Credential、记录自身启动实例、创建 `socketpair`、派生目标进程、签发 AUTHORITY 与 COMMIT 的整个握手窗口内，保持其部署契约中的启动器身份。本协议按 **real UID/GID** 核验启动器发送时凭据，因此 `S.launcher_uid` / `S.launcher_gid` 记录的是启动器在创建 `socketpair` 之前的 real UID/GID。启动器不得在握手完成前把 real UID/GID 改为应用用户，也不得在握手中途改变自身 real UID/GID；若后续消息的 real UID/GID 与 `S` 不一致，子进程必须拒绝。

启动器的 effective / saved UID/GID 可以与 real 不同（例如以 root 起动后保持 real=root、或以专用 `cogniweave-launcher` 用户运行）。它们不进入 `SCM_CREDENTIALS` 的默认字段，也不作为本协议的发送者身份。部署应记录并固定启动器的 real/effective/saved 集合，避免在握手窗口内调用 `setuid` / `setresuid` / `setgid` / `setresgid` 改变 real 凭证。

**子进程。** 子进程在 `clone3` / `fork` 之后、`exec` 官方启动入口之前，必须完成向应用用户的降权：使用 `setresgid` / `setresuid`（或等价、且最终使 real=effective=saved=应用用户的调用序列）把 real、effective、saved UID/GID 都设置为预期应用用户。官方启动路径发送 HELLO 时，其 `SCM_CREDENTIALS` 必须已经是该应用用户的 real UID/GID。`S.child_uid` / `S.child_gid` 记录的就是这个降权后的 real UID/GID。启动器核验 HELLO / ACK / ASSEMBLY_READY 时，要求发送时 real UID/GID 等于该记录值。降权不得推迟到 ACK 之后，更不得推迟到 COMMIT 之后。

**特权发送者指定非自身凭据。** 持有 `CAP_SYS_ADMIN`（历史上亦与 Unix 凭据传递的特权检查相关）的发送者，可能在 `sendmsg` 中显式给出不是自身 real UID/GID 的 `ucred`。本协议：

- 官方启动器与官方子进程都不得行使该能力；应让内核附着真实发送者凭据。
- 部署契约禁止应用用户持有 `CAP_SYS_ADMIN`、`CAP_SETUID`、`CAP_SETGID`，以免应用把自身 real UID 改为启动器 UID，或伪造发送时凭据。
- 若发送者已经持有这些 capability，则属于部署控制面扩大信任根或接近内核失陷。SDK 不能在用户态完整防御“可伪造内核凭据或可变成启动器 UID 的特权进程”。`pidfd` 与 `starttime` 仍能拒绝“不同进程实例”，但不能把一个已经能伪造内核凭据的主体重新变成普通应用攻击者。
- `CAP_SETUID` / `CAP_SETGID` 本身允许进程改变自己的 UID/GID；若启动器或子进程在握手中途改变 real UID/GID，对端必须因与 `S` 不一致而拒绝。

**`SO_PASSCRED`。** 两端都必须在第一次 `recvmsg` 之前启用，并用 `getsockopt` 核实。启用失败则 fail-closed。不得假设“未启用时内核仍会提供凭据”。缺失 `SCM_CREDENTIALS` 一律拒绝，见第 6.1 节。

### 5.7 内核最低版本

| API / 能力 | 最低内核版本 | 本协议要求 | 不可用时的行为 |
|---|---|---|---|
| `SCM_CREDENTIALS`、`SO_PASSCRED` | Linux 2.2 起已提供 | 必需 | 不得建立生产身份 |
| `AF_UNIX` `SOCK_SEQPACKET` | Linux 2.6.4 | 必需，见第 5.9 节 | fail-closed；不得静默改用 `SOCK_STREAM` |
| `pidfd_open(2)` | Linux 5.3 | 必需（自身 `pidfd`；以及 fallback 路径中的子进程 `pidfd`） | fail-closed；不得改用仅 PID 检查 |
| `clone3(2)` 与 `CLONE_PIDFD` | Linux 5.3 | 主路径必需；见第 5.8 节 | 仅当 fallback 前提全部满足时，才允许 `fork` + `pidfd_open`；否则 fail-closed |
| `waitid(P_PIDFD, ...)` | Linux 5.4 | 推荐，供启动器在不竞态 PID 的前提下回收子进程 | 若不可用，启动器必须只通过已持有的 `pidfd` 观察退出，不得退回到对 PID 数字做 `waitpid` 作为身份依据 |
| `PIDFD_GET_INFO` | 较新内核（Linux 6.13 引入；以目标内核头文件为准） | 可选增强 | 回退到 `/proc/self/fdinfo/<pidfd>` 的 `Pid:` 及 `/proc/<pid>/stat`；这不是静默降级为仅 PID 检查，因为仍要求持有该 `pidfd` |
| `SO_PASSPIDFD` / `SCM_PIDFD` | Linux 6.5 | 本轮不作为最低要求 | 忽略；使用第 5.4 节的显式 `SCM_RIGHTS` 传递 |
| `CLOCK_BOOTTIME` | Linux 2.6.39 | 必需，见第 6.13 节 | fail-closed；不得改用 `CLOCK_REALTIME` 作有效性判定 |
| 对启动器 `pidfd` 的 `poll` / `ppoll`（或等价 epoll） | 随 `pidfd` 可用（`pidfd_open` 为 Linux 5.3；进程级 pidfd poll 事件见 `pidfd_open(2)`） | Child 侧 Production Authority 存活观察的唯一允许接口（第 5.4.1 节） | 不可用则 fail-closed，不得改用 `waitid(P_PIDFD)` 或 `pidfd_send_signal(..., 0)` 替代 |
| 进程共享健壮互斥量（`PTHREAD_PROCESS_SHARED` + `PTHREAD_MUTEX_ROBUST`）与 `set_robust_list(2)` | 健壮 futex 为长期存在的 Linux 接口；glibc 健壮互斥量为 POSIX.1-2008 / glibc 2.12 | 方案 B 提交权对象，进入 `PRODUCTION_ACTIVE` 的线性化原语 | 不可用或无法注册 robust list 则 fail-closed，不得降级为 poll+CAS |
| `waitid(P_PIDFD)` | Linux 5.4 | 仅启动器对其子进程的 wait/reap，以及测试监督者确认退出 | 不得作为 Child 检查启动器的存活证明 |
| `pidfd_send_signal(2)` | Linux 5.1 | 不得作为 Production Authority 存活证明。若保留，仅限诊断，且必须标注 | 其成功或失败都不得单独决定激活 |

综合最低运行要求：生产身份建立路径要求 **Linux 5.3+**，并且必须具备 `SOCK_SEQPACKET`、`SCM_CREDENTIALS`、`SO_PASSCRED`、`pidfd` 与 `CLOCK_BOOTTIME`。推荐 Linux 5.4+ 以便 `waitid(P_PIDFD)`。不满足最低要求的平台必须拒绝生产建立，而不是改写协议。

### 5.8 `pidfd` 获取、SIGCHLD 与回收前提

**主路径：`clone3(CLONE_PIDFD)`。** 启动器在记录自身启动实例并创建 `socketpair` 之后，调用 `clone3` 并设置 `CLONE_PIDFD`，使内核在创建子进程的同一系统调用中返回该子进程的 `pidfd`。因此不存在“先得到 PID、再打开 pidfd”的窗口，也不依赖子进程在该窗口内尚未被 reap。

即使启动器进程把 `SIGCHLD` 设为 `SIG_IGN` 或设置了 `SA_NOCLDWAIT`，主路径上的 `pidfd` 仍然指向创建出的那个实例，而不会在创建当时被转向其他进程。子进程若随后立即退出，启动器会通过该 `pidfd` 观察到退出并 fail-closed；这与“拿到了错误进程的 pidfd”不是同一问题。尽管如此，官方启动器仍应避免在握手期间把 `SIGCHLD` 设为 `SIG_IGN` 或设置 `SA_NOCLDWAIT`，以免丢失可审计的退出状态。推荐使用 `waitid(P_PIDFD)` 回收。

**Fallback：`fork()` + `pidfd_open()`。** 仅当 `clone3` 或 `CLONE_PIDFD` 不可用（例如被 seccomp 拦截、或运行时无法发出该调用），**并且**下列前提全部成立时，才允许使用：

1. `SIGCHLD` 不得为 `SIG_IGN`。
2. 不得设置 `SA_NOCLDWAIT`。
3. 不得有其他线程、信号处理函数或组件在 `pidfd_open` 成功之前对本次子进程做 `wait` / `waitpid` / `waitid` / reap。
4. 启动器必须在 `fork` 前阻塞 `SIGCHLD`（例如 `pthread_sigmask` / `sigprocmask`），在 `fork` 成功后立即、且在恢复 `SIGCHLD` 交付之前调用 `pidfd_open(child_pid, 0)`，然后再恢复信号掩码。
5. `pidfd_open` 失败（包括 `ESRCH`，可能表示子进程已退出并被回收，PID 可能已无效或已被重用）时，必须 fail-closed：不得继续握手，不得改用 PID 数字绑定，若仍能确定该子进程则应将其终止，不得留下半开通道。

若 `clone3` 不可用，且上述任一前提不满足，必须 fail-closed，不得派生生产子进程。

**禁止。** 在未满足内核与回收前提时，不得声称 PID 与 `pidfd` 已可靠绑定。不得把“我们通常会很快调用 `pidfd_open`”写成前提已经满足。

**后续实现任务（本轮不实现）。** 官方启动器必须能够发出 `clone3` 或满足前提的 `fork` + `pidfd_open`。若启动器以 Node.js 编写，则需要本地辅助或原生绑定；不得把 `child_process.fork` / `spawn` 在不提供 `pidfd` 的情况下当作本协议的派生原语。该项只记录为获批后的实现任务。

### 5.9 `SOCK_SEQPACKET` 消息边界（锁定传输）

第三轮使用 `SOCK_STREAM` 并把每次 `sendmsg` / `recvmsg` 写成完整帧，这是不正确的。`SOCK_STREAM` 是字节流：允许短写与部分读取，控制消息关联到字节流中的特定位置，一次 `recvmsg` 可能跨越多个逻辑帧或只读到半帧，从而使 `SCM_CREDENTIALS` 与应用帧错位。

本协议锁定：

```c
socketpair(AF_UNIX, SOCK_SEQPACKET, 0, sv)
```

理由：`AF_UNIX` `SOCK_SEQPACKET` 在 Linux 上保留消息边界，支持每条消息独立的 ancillary data（`SCM_CREDENTIALS`、`SCM_RIGHTS`），并且是面向连接、可靠、保序的。成功的 `sendmsg` 要么把整个消息交给对端队列，要么失败；不存在“COMMIT 只写了一半进入流中”的协议状态。这与最终提交的原子性要求一致。

`SOCK_SEQPACKET` 不可用（创建失败或被策略禁止）时必须 fail-closed，**不得**回退到 `SOCK_STREAM`，也不得回退到普通 pipe 或 `SOCK_DGRAM`。本轮不提供 `SOCK_STREAM` 的完整帧重组规范，因为该传输已被拒绝。

锁定的消息语义：

- **消息边界。** 每一条协议消息对应恰好一次 `sendmsg` 与一次 `recvmsg`。接收方不得拼接多个 `recvmsg` 来组成一个应用帧，也不得把一次 `recvmsg` 的数据拆成多个应用帧。
- **最大帧长度。** `MAX_FRAME = 65536` 字节（应用载荷）。发送方必须在该上限之内发送。接收方必须提供不小于 `MAX_FRAME` 的数据缓冲区，以及足够容纳本节允许的全部控制消息的控制缓冲区（至少可同时放下一个 `SCM_CREDENTIALS` 与一个携带两个 FD 的 `SCM_RIGHTS`；推荐预留明显更大的控制缓冲以防截断误判，但仍以标志为准）。
- **超长帧。** 发送方不得发送超过 `MAX_FRAME` 的帧。接收方若看到 `MSG_TRUNC`，或在 `MSG_TRUNC` 未置位但实现无法证明消息完整时，一律 fail-closed。恰好填满 `MAX_FRAME` 的消息仍须检查 `MSG_TRUNC`，以区分“正好这么长”与“更长而被截断”。
- **`MSG_TRUNC`。** 表示应用数据被截断。无论截断了多少，都拒绝该消息并进入 ABORTED。不得使用截断后的部分载荷。
- **`MSG_CTRUNC`。** 表示控制消息被截断。可能丢失 `SCM_CREDENTIALS`、`pidfd` 或其他 FD。一律 fail-closed。不得在控制数据不完整时继续验证或“尽力而为”。
- **缺失 `SCM_CREDENTIALS`。** 任何协议消息缺少发送时凭据，一律拒绝。
- **重复 `SCM_CREDENTIALS`。** 同一消息中出现两个或更多 `ucred` 控制消息，一律拒绝。
- **非法 ancillary data。** 只允许：所有消息上的恰好一个 `SCM_CREDENTIALS`；以及仅在 AUTHORITY 消息上的恰好一个 `SCM_RIGHTS`，且恰好按固定顺序传递两个 FD（启动器 `pidfd`，然后是 Commit Authority `memfd`）。HELLO、ACK、ASSEMBLY_READY、COMMIT、`COMMIT_VERIFIED_READY` 上出现 `SCM_RIGHTS` 或其他控制消息，一律拒绝。出现未知 `cmsg_level` / `cmsg_type`、多余或不足的 FD、或在 AUTHORITY 上传递不是这两个对象的 FD，一律拒绝。收到的非法 FD 必须关闭，不得泄漏到后续逻辑。
- **重放与乱序。** 内核上的 `AF_UNIX` `SOCK_SEQPACKET` 保序、可靠。应用层不得接受“错误阶段的帧类型”、重复类型、或把旧 `nonce` / 旧 `authority_id` / 旧 `S` 的帧当作当前握手的一部分。此类消息一律使本连接进入 ABORTED。本协议不在同一连接上并行交错多条握手。
- **发送失败。** `sendmsg` 失败、短发送（对 SEQPACKET 应视为失败）、或被信号中断后无法完整重试，一律 fail-closed。
- **接收失败。** 在预期消息到达前出现 EOF、`ECONNRESET`、超时、`recvmsg` 错误，一律 fail-closed。EOF 只证明对端此时已关闭或退出，不得被解释为对端在此前某窗口内持续存活，也不得被解释为 COMMIT 已被接受。

### 5.10 机制对照

| 机制 | 采集时间 | 描述对象 | 启动器用于验证子进程？ | 子进程用于验证启动器？ |
|---|---|---|---|---|
| `SO_PEERCRED` | `connect` / `socketpair` 创建时 | FD 创建/连接时的对端 | 不得作为充分依据，也不得作为主要依据 | 仅次要检查：该对由预期启动器 UID 在创建时建立。不得用它与发送时 PID 数值相等来证明启动器实例 |
| `SCM_CREDENTIALS` | 每次 `sendmsg` 时 | 该次消息的真实发送进程（real UID/GID + PID 提示） | 是，主要的发送者身份依据，且必须与子进程 `pidfd` 及 `child_starttime` / `boot_id` 结合 | 是，主要的发送者身份依据，且必须与启动器 `pidfd`、强制 `launcher_starttime` 及签名结合 |
| 子进程 `pidfd` | `clone3(CLONE_PIDFD)` 原子返回，或满足前提的 `fork` + `pidfd_open` | 本次派生的子进程实例 | 是，用于把 PID 提示绑定到实例 | 不由子进程用来鉴定启动器 |
| 启动器 `pidfd` | 创建 `socketpair` 前由启动器对自身 `pidfd_open`，随 AUTHORITY 传递 | 原始启动器进程实例 | 启动器持有自己的一份，不用于鉴定子进程 | 是，用于把启动器发送时 PID 绑定到实例 |
| `boot_id` + 两端 `starttime` | 启动器在 `socketpair` 前采集自身；子进程创建后采集子进程；HELLO 前子进程再采集自身 | 某次启动上的两端进程实例 | 是，与 pidfd、发送时凭据一起核验；`child_starttime` 强制 | 是，与帧内 `S` 及启动器 `pidfd` 比对；`launcher_starttime` 强制 |
| PID | 任意时刻的数字 | 可被回收的标识 | 仅辅助提示 | 仅辅助提示 |
| 签名私钥封印 + 官方验证公钥 | 启动器发送 AUTHORITY / COMMIT 时签名，子进程接收时验签 | 帧由持有签名私钥的启动器签发 | 启动器持有私钥，不向子进程出示 | 是，证明帧内容未被普通应用伪造。签名成功不是存活证明 |
| 应用协议载荷 | 握手过程 | 入口、模块 URL、inode 角色、nonce、`authority_id` 等 | 必须与创建时记录和发送时凭据一起核验，不能单独建立身份 | 必须与签名和发送时凭据一起核验 |
| EOF / `poll` / `ppoll`（Child 对启动器 pidfd 的唯一允许存活观察） | 该次系统调用返回时 | 对端在返回时是否已关闭、已成为 zombie 或已被 reap | 只用于检测已经发生的退出并 fail-closed，提供命题 L-verify | 只用于检测已经发生的退出并 fail-closed。不是命题 L-linearize，不是未来存活保证，不得与本地 CAS 合称跨进程原子操作。`waitid(P_PIDFD)` 与 `pidfd_send_signal(..., 0)` 不是本行的可互换项 |
| Commit Authority Object（进程共享健壮互斥量） | 启动器成功解锁时（线性化）；Child 随后观察到干净加锁或 `EOWNERDEAD` | 提交权被活着的所有者干净释放，或在持有期间死亡 | 是，进入 `PRODUCTION_ACTIVE` 的唯一线性化机制（方案 B，第 6.7.3 节） | 是，且仅此一次。排队 COMMIT 帧或一次成功的 `poll` 都不是充分的线性化 |

---

## 6. 双向身份验证与最终提交协议

**第六轮修订说明（§6）：** 保持 ADR-BA-10 的规定——ACK 不是激活许可，唯一线性化点是进入 `PRODUCTION_ACTIVE`。废止第五轮把该进入动作实现为“两次 pidfd 检查后 Child 本地原子切换”的机制，改由方案 B 的 Commit Authority 解锁实现。继续拒绝“启动器退出后仍可接受已排队 COMMIT”。`ACK_SENT`、规范编码与时间语义保持锁定。

本节给出可实现的协议定义。生产身份不得在最终提交完成之前被应用。任何步骤失败都必须 fail-closed：不发送尚未发送的 AUTHORITY 或 COMMIT，不建立生产身份，不对生产开放 Runtime，不产生第 6.10 节规定的必须推迟的持久化副作用，并销毁已准备但未提交的 Runtime。

不得仅凭 PID 相等、环境变量、argv、调用方声明、继承 FD 的存在、ACK 已通过、Runtime 对象已构造、一次 `poll` 存活检查、`waitid` 结果、`pidfd_send_signal(..., 0)` 成功、或仅因 COMMIT 帧已通过验签来建立身份或激活生产。

第三轮流程 HELLO → AUTHORITY → ACK → 启动器验证 ACK / 关闭通道 → 子进程消费 → Runtime Assembly → Production Identity **不再有效**。本轮完整协议线序为：

```
HELLO
  → AUTHORITY（SCM_RIGHTS：启动器 pidfd + Commit Authority memfd）
  → ACK
  → AUTHORITY_CONSUMPTION（子进程本地步骤，不是线上消息）
  → ASSEMBLY_PREPARE（子进程本地步骤，不是线上消息）
  → ASSEMBLY_READY
  → COMMIT（认证载荷；还不是线性化）
  → COMMIT 帧验证 + 第 5.4.1 节 poll 观察 → COMMIT_VERIFIED
  → COMMIT_VERIFIED_READY
  → 启动器解锁 Commit Authority（唯一线性化点，进入 PRODUCTION_ACTIVE）
  → 子进程干净加锁观察后，对生产开放 Runtime
```

AUTHORITY_CONSUMPTION 与 ASSEMBLY_PREPARE 是必须独立记录的语义阶段，允许在实现中使用内部状态名，但不得与验证或最终提交合并，也不得省略。

### 6.1 通道与 FD 表约定

- 通道锁定为 `socketpair(AF_UNIX, SOCK_SEQPACKET, 0, sv)`，完整消息语义见第 5.9 节。不得用普通 pipe 或 `SOCK_STREAM` 代替。
- 启动器必须在创建 `socketpair` **之前**记录自身启动实例：`boot_id`、`launcher_pid_hint`、`launcher_starttime`、`launcher_uid`、`launcher_gid`，并打开启动器自身 `pidfd`。
- 启动器在创建后立即对**两端**做 `fstat`，分别记录 `launcher_socket_inode` 与 `child_socket_inode`（`st_dev` + `st_ino`）。二者是不同的 endpoint，不得当成同一个 inode。
- 仅清除子进程端的 `FD_CLOEXEC`，使其能在官方 `exec` 后仍然可用。启动器端应保持 `FD_CLOEXEC`，以免启动器自身意外 exec 时泄漏。启动器自身 `pidfd` 与 Commit Authority `memfd` 都应对子进程保持 `FD_CLOEXEC`，只通过 AUTHORITY 的 `SCM_RIGHTS` 按固定顺序显式传递（第 6.7.3.1 节）。
- 子进程创建之后，启动器（父进程）必须立即关闭自己持有的那份**子进程端** FD，只保留启动器端 FD 与子进程 `pidfd`。子进程必须关闭启动器端 FD，只保留子进程端。
- 启动器在 `exec` 前清理子进程 FD 表：除标准输入/输出/错误（若按部署保留）与协议子进程端之外，关闭其余继承 FD。协议 FD 以**代码常量规定的固定编号**交给官方启动入口（本设计锁定为文件描述符 `3`）。该编号是实现约定，不是环境变量，不得由 `process.env` 或 argv 选择。
- 官方启动路径只使用该固定编号上的 FD 进行本协议。普通应用把自建 socket 放到 FD 3 再执行官方入口，仍必须在握手验证中失败。
- 双方在第一次 `recvmsg` 之前设置并核实 `SO_PASSCRED`。
- 协议 FD 与 Commit Authority 映射必须保持打开，直到方案 B 线性化完成或进入 ABORTED。第三轮“验证 ACK 后立即关闭通道再消费并装配”的顺序必须废除：关闭通道会导致 COMMIT 无法送达。消费、装配准备与最终提交都发生在通道仍然可用的窗口内。生产激活之后，双方必须关闭协议 FD，并对任何残留描述符设置 `FD_CLOEXEC`。

### 6.2 协议状态机

**第六轮修订说明（§6.2）：** 保持第五轮插入的独立状态 `ACK_SENT` 以及全部十一个协议语义状态。重新定义 `COMMIT_VERIFIED` 与到 `PRODUCTION_ACTIVE` 的转换：前者是 COMMIT 帧验证完成、可发送 `COMMIT_VERIFIED_READY` 并等待提交权释放的可停留但不可对生产开放的状态；后者的线性化由启动器解锁 Commit Authority 完成，而不是由 Child 本地原子存储完成。

下列十一个状态是协议语义状态，不是可随意合并的实现别名。允许增加纯内部书签状态，但不得合并以下语义阶段：（a）Authority 验证与 ACK 发送；（b）Authority 消费；（c）Runtime Assembly 准备；（d）最终提交与生产激活。尤其不得合并 `AUTHORITY_VERIFIED` 与 `ACK_SENT`，也不得合并 `ACK_SENT` 与 `AUTHORITY_CONSUMED`。

| 状态 | 含义 | 谁持有该观察 |
|---|---|---|
| `UNTRUSTED` | 通道已建立或官方启动路径已进入，但尚无已验证的对端消息 | 双方起点 |
| `HELLO_VERIFIED` | 启动器已按发送者身份与子进程实例验证 HELLO | 启动器 |
| `AUTHORITY_ISSUED` | 启动器已发送封印的 AUTHORITY（含启动器 `pidfd`） | 启动器 |
| `AUTHORITY_VERIFIED` | 子进程已验证 AUTHORITY 的发送者身份、启动器进程实例、封印、规范编码、时间有效性与 `S`，但尚未发送 ACK，也尚未消费 | 子进程 |
| `ACK_SENT` | 子进程已发送 ACK。ACK 只证明 AUTHORITY 已验证。启动器在按第 6.6 节验证该 ACK 后，可以观察到“对端声称已验证”。这仍不是消费，不是装配准备，更不是提交 | 子进程；启动器持有对应观察 |
| `AUTHORITY_CONSUMED` | 子进程已在本启动实例一次性消费该 Authority，通道与消费标记已更新，但尚未完成装配准备 | 子进程本地 |
| `ASSEMBLY_PREPARED` | Runtime Assembly 已成功构造；尚未对生产请求开放；尚未产生未经最终提交授权的生产副作用 | 子进程本地 |
| `ASSEMBLY_READY_SENT` | 子进程已发送 ASSEMBLY_READY，正在等待 COMMIT | 子进程；启动器在验证该帧后处于“可以发送 COMMIT”的对应观察 |
| `COMMIT_VERIFIED` | 子进程已完成 COMMIT 帧的全部验证（含第 5.4.1 节 `poll` 观察），并可以发送 `COMMIT_VERIFIED_READY`，正在等待方案 B 提交权被干净释放。该状态允许作有限停留（等待解锁或超时），但不得对生产开放，也不得产生必须推迟的副作用 | 子进程；启动器在验证 `COMMIT_VERIFIED_READY` 后处于“可以释放提交权”的对应观察 |
| `PRODUCTION_ACTIVE` | 线性化点已完成：启动器已成功解锁 Commit Authority，生产身份已建立；子进程在干净观察后把 Runtime 对生产开放 | 协议线性化由启动器的成功解锁构成；子进程持有本地观察。启动器不能单凭“我已 sendmsg(COMMIT)”或“我已 unlock”就证明对端已经开放 Runtime |
| `ABORTED` | 终态。不得建立生产身份，必须销毁已准备的 Runtime，必须关闭通道 | 任一方 |

允许的前进转换：

```
UNTRUSTED
  --启动器验证 HELLO--> HELLO_VERIFIED
  --启动器发送 AUTHORITY--> AUTHORITY_ISSUED
  --子进程验证 AUTHORITY--> AUTHORITY_VERIFIED
  --子进程发送 ACK--> ACK_SENT
  --子进程完成本地消费--> AUTHORITY_CONSUMED
  --子进程完成装配准备--> ASSEMBLY_PREPARED
  --子进程发送 ASSEMBLY_READY--> ASSEMBLY_READY_SENT
  --子进程按第 6.7.2 节验证 COMMIT 帧（含第 5.4.1 节 poll）--> COMMIT_VERIFIED
  --子进程发送 COMMIT_VERIFIED_READY，启动器成功解锁 Commit Authority--> PRODUCTION_ACTIVE
```

任何非法转换、超时、发送者或实例不匹配、启动器在方案 B 线性化之前退出或在持有提交权期间死亡、`pidfd poll` 在线性化前显示 zombie / reap / 错误、签名失败、非规范编码、时间有效性失败、消息边界失败、提交权返回 `EOWNERDEAD` / `ENOTRECOVERABLE` / 超时 / 歧义，都进入 `ABORTED`。`PRODUCTION_ACTIVE` 与 `ABORTED` 都是终态；前者之后的启动器退出不再撤销生产激活，后者不得再被提升。

`COMMIT_VERIFIED` 与 `PRODUCTION_ACTIVE` 之间不允许插入可产生生产副作用或对外监听的窗口。实现必须把“验证成功”与“切换到 PRODUCTION_ACTIVE”放在同一原子临界区内；若验证成功后、切换前发生失败，必须进入 `ABORTED`，视同 COMMIT 未被接受。

下列各款对每个状态给出完整语义。若实现使用内部别名，必须能一一映射到下表，且不得减少禁止项。

#### `UNTRUSTED`

1. 进入条件：启动器已按第 6.1、6.4 节步骤 1 准备通道并派生子进程，或官方启动路径已占用固定协议 FD；尚无已验证的对端消息。
2. 允许执行的操作：设置 `SO_PASSCRED`；子进程发送 HELLO；启动器接收并验证 HELLO。
3. 禁止执行的操作：发送或接受 AUTHORITY、ACK、ASSEMBLY_READY、COMMIT；消费 Authority；构造可对外的 Runtime；任何必须推迟的副作用；公开 API 发起握手。
4. 成功转换条件：启动器按第 6.4 节步骤 3 验证 HELLO 成功，进入 `HELLO_VERIFIED`。
5. 失败转换条件：HELLO 缺失、非法、发送者或实例不匹配、超时、EOF 或消息边界失败，进入 `ABORTED`。
6. 进程退出时的处理：任一方退出，对端进入 `ABORTED`。无生产身份，无已准备 Runtime，允许 Supervisor 以全新启动实例重试。

#### `HELLO_VERIFIED`

1. 进入条件：启动器已成功验证 HELLO。
2. 允许执行的操作：启动器构造并发送 AUTHORITY（含启动器 `pidfd` 与规范编码封印）。
3. 禁止执行的操作：把 HELLO 当作消费或激活；发送 COMMIT；关闭通道后再补发 AUTHORITY。
4. 成功转换条件：启动器成功 `sendmsg(AUTHORITY)`，进入 `AUTHORITY_ISSUED`。
5. 失败转换条件：构造、签名或发送失败，进入 `ABORTED`，不发送尚未发送的 AUTHORITY。
6. 进程退出时的处理：启动器退出则子进程因超时或 EOF 进入 `ABORTED`。子进程退出则启动器经子进程 `pidfd` 观察后 `ABORTED`，不得再发送 AUTHORITY。

#### `AUTHORITY_ISSUED`

1. 进入条件：启动器已发送封印的 AUTHORITY。
2. 允许执行的操作：子进程接收并按第 6.4 节步骤 5 验证 AUTHORITY；启动器等待 ACK。
3. 禁止执行的操作：子进程在验证完成前发送 ACK、消费或装配；启动器在收到合法 ACK 之前、以及在收到合法 ASSEMBLY_READY 之前发送 COMMIT。
4. 成功转换条件：子进程验证全部成功，进入 `AUTHORITY_VERIFIED`。
5. 失败转换条件：验证失败、编码非规范、时间无效、`pidfd` 或凭据失败，进入 `ABORTED`；子进程不发送 ACK。
6. 进程退出时的处理：启动器退出则子进程不得消费或激活，必须 `ABORTED`。子进程退出则启动器 `ABORTED`。已收到但未完成验证的帧必须丢弃。

#### `AUTHORITY_VERIFIED`

1. 进入条件：子进程已完成 AUTHORITY 的全部验证，但尚未发送 ACK，也尚未消费。
2. 允许执行的操作：子进程发送 ACK。
3. 禁止执行的操作：消费 Authority；构造 Runtime Assembly；发送 ASSEMBLY_READY；对生产开放；任何必须推迟的副作用。ACK 尚未发出，不得把本状态描述为“已通知启动器”。
4. 成功转换条件：子进程成功 `sendmsg(ACK)`，进入 `ACK_SENT`。
5. 失败转换条件：发送失败、通道错误或超时，进入 `ABORTED`。不得消费。
6. 进程退出时的处理：任一方退出均 `ABORTED`。无消费标记，无已准备 Runtime。允许全新实例重试。

#### `ACK_SENT`

1. 进入条件：子进程已成功发送 ACK。启动器若验证 ACK 成功，只记录“已验证的 ACK”，状态观察仍不等于消费或激活。
2. 允许执行的操作：启动器按第 6.6 节完整重做 ACK 的发送者与实例核验，然后等待 ASSEMBLY_READY。子进程仅在 ACK 已发出后，才允许进入本地 `AUTHORITY_CONSUMPTION`。
3. 禁止执行的操作：把 ACK 解释为已消费、已准备或已激活；启动器关闭通道；启动器发送 COMMIT；子进程对生产开放或产生必须推迟的副作用。
4. 成功转换条件：子进程在模块私有临界区内完成一次性消费，进入 `AUTHORITY_CONSUMED`。
5. 失败转换条件：ACK 验证失败、消费失败、超时、EOF 或启动器退出，进入 `ABORTED`。不得装配。
6. 进程退出时的处理：启动器在本状态退出，子进程不得继续消费后激活，必须 `ABORTED`。子进程退出，启动器 `ABORTED`。消费若尚未完成，不得留下可被公开 API 继续使用的半开状态。

#### `AUTHORITY_CONSUMED`

1. 进入条件：本启动实例上的 Authority 已一次性消费成功。
2. 允许执行的操作：按第 6.10 节允许的范围进行 Runtime Assembly 准备。
3. 禁止执行的操作：再次消费同一 Authority；对生产开放；Migration、Store 写入、Journal/Outbox、对外监听或其他必须推迟的副作用；把消费成功当作激活。
4. 成功转换条件：第 6.7.1 节全部证明义务满足，进入 `ASSEMBLY_PREPARED`。
5. 失败转换条件：准备失败或试图跨越副作用门禁，进入 `ABORTED`，销毁已部分构造的对象。
6. 进程退出时的处理：启动器退出，子进程必须 `ABORTED` 并销毁任何已部分准备的对象，不得激活。子进程退出，启动器 `ABORTED`。允许全新实例重试。消费标记只存在于将要退出的该进程内。

#### `ASSEMBLY_PREPARED`

1. 进入条件：Runtime Assembly 已成功构造并封存，且第 6.7.1 节第 4、5 项仍然成立。
2. 允许执行的操作：发送 ASSEMBLY_READY。
3. 禁止执行的操作：对生产开放；必须推迟的副作用；在发送 ASSEMBLY_READY 前把该对象暴露给公开 API 或普通应用模块。
4. 成功转换条件：子进程成功 `sendmsg(ASSEMBLY_READY)`，进入 `ASSEMBLY_READY_SENT`。
5. 失败转换条件：发送失败、证明义务不再成立，进入 `ABORTED` 并销毁已准备 Runtime。
6. 进程退出时的处理：任一方退出均不得激活；已准备 Runtime 必须销毁。允许全新实例重试。

#### `ASSEMBLY_READY_SENT`

1. 进入条件：子进程已发送 ASSEMBLY_READY，并维持第 6.7.1 节第 4、5 项。
2. 允许执行的操作：启动器验证该帧；仅在全部验证成功后发送 COMMIT。子进程等待 COMMIT，并持续持有启动器 `pidfd`。
3. 禁止执行的操作：子进程在合法 COMMIT 被接受前进入生产激活；启动器在验证失败后仍发送 COMMIT；用缓存身份跳过发送者或 `pidfd` 检查。
4. 成功转换条件：子进程按第 6.7.2 节完成 COMMIT 帧验证，进入 `COMMIT_VERIFIED`。不得在本转换中直接进入 `PRODUCTION_ACTIVE`。
5. 失败转换条件：超时、EOF、COMMIT 缺失、篡改、重放、编码或时间失败、凭据失败，或第 5.4.1 节 `poll` 在线性化前失败（含启动器已退出、已成为 zombie、已被 reap、`pidfd` 失效、验证歧义），进入 `ABORTED` 并销毁已准备 Runtime。
6. 进程退出时的处理：启动器在方案 B 线性化之前退出，子进程必须 `ABORTED`，即使内核队列中已有 COMMIT。子进程在线性化前退出，启动器不得再解锁提交权以“代为激活”，必须 `ABORTED`，队列中的 COMMIT 被丢弃。允许全新实例重试。

#### `COMMIT_VERIFIED`

1. 进入条件：子进程已完成第 6.7.2 节对 COMMIT 帧的全部验证，包括第 5.4.1 节在该阶段的 `poll` 观察成功（L-verify）。此时提交权仍必须由启动器持有。
2. 允许执行的操作：发送恰好一次 `COMMIT_VERIFIED_READY`；然后对 Commit Authority 做带超时的加锁等待。仍不得对生产开放。
3. 禁止执行的操作：对生产开放；产生必须推迟的副作用；把本状态暴露为可观察的生产可用状态；用 `poll` 成功或本地 CAS 直接进入 `PRODUCTION_ACTIVE`；在未发送 `COMMIT_VERIFIED_READY` 前以激活为目的阻塞在互斥量上；把 `waitid(P_PIDFD)` 或 `pidfd_send_signal(..., 0)` 当作继续前进的条件。
4. 成功转换条件：启动器成功解锁 Commit Authority（这是唯一线性化点），并且子进程的加锁返回 0（不是 `EOWNERDEAD`），`commit_word` 为 `RELEASED` 且绑定一致。然后子进程将本地状态记为 `PRODUCTION_ACTIVE`。
5. 失败转换条件：`EOWNERDEAD`、`ENOTRECOVERABLE`、超时、`poll` 在线性化前显示退出或错误、绑定不一致、启动器在解锁前退出，或等待被中断且无法完成有效观察，进入 `ABORTED`，视同 COMMIT 未被接受。
6. 进程退出时的处理：若 Child 在启动器解锁前退出，视同未被接受，无生产身份，启动器不得再解锁以代为激活。若启动器已解锁而 Child 在完成本地观察前退出，协议线性化已经发生，但没有仍在运行的进程持有可使用的生产身份，且不得已有持久化副作用；不得留下可复用的半提交磁盘状态。

#### `PRODUCTION_ACTIVE`

1. 进入条件：方案 B 线性化点已完成，即启动器已成功解锁 Commit Authority。子进程在干净观察之后才执行本状态的本地记录与 Runtime 开放。
2. 允许执行的操作：建立并应用 Production Identity；对生产开放 Runtime；执行第 6.10 节中推迟到最终提交之后的副作用；关闭协议 FD 与提交权映射。
3. 禁止执行的操作：再次接受 COMMIT、再次释放或再次消费提交权，或再次消费 Authority；因启动器随后退出而撤销已激活的 Runtime；公开 API 首次装配或替换 Assembly。
4. 成功转换条件：无协议前进转换。本状态为成功终态。
5. 失败转换条件：不得因启动器随后退出转入 `ABORTED`。此后的运行时失败按普通生产进程故障处理，不是握手失败。
6. 进程退出时的处理：启动器随后退出，不撤销已激活的 Runtime。子进程随后退出，属于普通生产进程退出；身份随进程结束，不自动转移。由 Supervisor 按生产重启策略发起全新实例。

#### `ABORTED`

1. 进入条件：任一失败转换、非法消息、线性化前的第 5.4.1 节 `poll` 失败、提交权 `EOWNERDEAD` / 超时 / 歧义、编码或时间失败、或线性化前的进程退出。
2. 允许执行的操作：关闭通道，销毁已准备但未提交的 Runtime，清除 nonce 与未消费帧，记录审计事件。
3. 禁止执行的操作：建立或提升生产身份；对生产开放；产生必须推迟的副作用；从本状态提升到任何成功状态。
4. 成功转换条件：无。
5. 失败转换条件：无。本状态为失败终态。
6. 进程退出时的处理：进程应失败闭退出。允许 Supervisor 以全新启动实例重试，不得重用旧帧、旧 nonce、旧 `authority_id` 或旧 `S`。

### 6.3 协议消息定义

所有帧都包含：`type`、`version`。版本不识别则拒绝。载荷不得把 Deployment Credential、签名私钥、nonce 明文或可重放的完整 Authority 明文写入环境、argv、日志、审计或磁盘。每条消息都由内核附着恰好一份 `SCM_CREDENTIALS`。除 AUTHORITY 按规定传递两个 FD 外，其它线上帧不得传递 FD。

**HELLO（子进程 → 启动器）**

- 发送前提：官方启动路径已占用固定协议 FD，已设置 `SO_PASSCRED`，已完成降权，尚未运行普通应用模块，状态为 `UNTRUSTED`。
- 字段：`type = HELLO`；`boot_id`；`child_starttime`；`child_pid_hint`；`child_local_inode`（子进程对其协议 FD 做 `fstat` 得到的本地 endpoint inode）；`intended_official_entry`；`canonical_process_trust_module_url`；`child_nonce`（高熵一次性随机数）。
- 发送者身份：子进程发送时 `SCM_CREDENTIALS`（real UID/GID + PID 提示）。
- 进程实例：启动器按第 6.6 节对照子进程 `pidfd`、`child_starttime`、`boot_id`、降权后的 `child_uid` / `child_gid`。
- 完整性：帧格式、版本、长度、`child_nonce` 熵。HELLO 本身不签名。
- 成功转换：启动器进入 `HELLO_VERIFIED`。
- 失败：启动器不发送 AUTHORITY，双方 `ABORTED`。

**AUTHORITY（启动器 → 子进程，仅在 HELLO 验证通过后发送）**

- 发送前提：启动器处于 `HELLO_VERIFIED`。
- 字段：`type = AUTHORITY`；`launcher_nonce`（高熵，每个启动实例唯一）；`authority_id`（本次签发的唯一标识）；完整启动实例 `S`（第 8 节，封印覆盖两端进程实例字段与两端 socket inode）；`hello_binding`（第 6.12 节：对已验证 HELLO 指定字段集之 CDE 字节的 SHA-256）；`intended_official_entry`、`canonical_process_trust_module_url`；`key_id`（32 字节 bstr）；`issued_at_boottime_ns`、`expires_at_boottime_ns`（第 6.13 节；短时有效，仅覆盖握手、消费、装配准备与最终提交窗口，上限 30 秒）；可选审计字段 `issued_at_utc`（不参与有效性判定，但仍计入签名输入若出现）；`seal`（外层 RFC 9052 `COSE_Sign1` / Ed25519，见第 6.12 节）。
- 控制消息：`SCM_CREDENTIALS`（启动器发送时凭据）以及恰好一个 `SCM_RIGHTS`，按固定顺序携带两个 FD：启动器自身 `pidfd`，然后是 Commit Authority `memfd`。
- 发送者身份：启动器发送时 `SCM_CREDENTIALS`。
- 进程实例：子进程按第 6.5 节对照启动器 `pidfd`、强制 `launcher_starttime`、`launcher_uid` / `launcher_gid`、`boot_id`。
- 完整性：官方验证公钥按第 6.12 节验签；编码必须为 CDE；`key_id` 已知且未被撤销；`S` 与本进程观察一致；时间有效性按第 6.13 节成立。
- 成功转换：启动器进入 `AUTHORITY_ISSUED`；子进程验证通过后进入 `AUTHORITY_VERIFIED`。
- 失败：子进程不发送 ACK，不消费，双方 `ABORTED`。已收到的 `pidfd` 必须关闭。

**ACK（子进程 → 启动器）**

- 发送前提：子进程处于 `AUTHORITY_VERIFIED`。ACK **只**证明 AUTHORITY 已验证，不证明已消费，不证明装配已准备，不授权生产激活。
- 字段：`type = ACK`；`child_nonce`；`launcher_nonce`；`authority_id`；如需确认只能重复已计算的 `hello_binding`（32 字节），不得包含可重放的明文 Authority，也不得使用未规定的“确认摘要”开放格式。字段编码见第 6.12 节。
- 发送者身份与进程实例：与 HELLO 相同，启动器必须完整重做发送者与实例核验，不得复用“刚才 HELLO 已经过了”作为本次 ACK 的证明。
- 完整性：nonce 与 `authority_id` 绑定本次握手；阶段必须正确；时间有效性按第 6.13 节仍然成立。
- 成功转换：子进程进入 `ACK_SENT`。启动器记录“已验证的 ACK”，继续等待 ASSEMBLY_READY。只有进入 `ACK_SENT` 之后，子进程才允许进入本地 `AUTHORITY_CONSUMPTION`。
- 失败：双方 `ABORTED`。不得消费，不得装配。

**AUTHORITY_CONSUMPTION 与 ASSEMBLY_PREPARE** 不是线上消息。它们的前置条件、证明义务与失败结果见第 6.4 节步骤 7–8 与第 7.5、7.6 节。

**ASSEMBLY_READY（子进程 → 启动器）**

- 发送前提：见第 6.7.1 节。状态必须已经是 `ASSEMBLY_PREPARED`。
- 字段：`type = ASSEMBLY_READY`；`child_nonce`；`launcher_nonce`；`authority_id`；`consumption_binding`（已消费 Authority 的不可重放摘要，不得含明文）；`assembly_prepare_binding`（已准备 Runtime 的摘要，不得含秘密）；明确声明：尚未对生产请求开放，尚未产生未经最终提交授权的生产副作用。
- 发送者身份与进程实例：与 HELLO / ACK 相同，启动器必须再次完整核验，并再次通过子进程 `pidfd` 确认发送者仍是原实例。该检查只证明发送 ASSEMBLY_READY 的那一刻，不证明此后持续存活。
- 完整性：与当前握手的 nonce、`authority_id`、`S` 一致；阶段正确；不是重放。
- 成功转换：子进程进入 `ASSEMBLY_READY_SENT`；启动器仅在全部验证成功后才允许发送 COMMIT。
- 失败：双方 `ABORTED`；子进程必须销毁已准备的 Runtime。

**COMMIT（启动器 → 子进程）**

- 发送前提与精确定义见第 6.7.2 节。
- 字段：`type = COMMIT`；`child_nonce`；`launcher_nonce`；`authority_id`；`assembly_ready_binding`（对已验证 ASSEMBLY_READY 的绑定）；`S` 的标识字段（至少 `boot_id`、两端 starttime、两端 inode、两端 UID/GID、`authority_id`、nonce）；`key_id`；`seal`（使用同一 Authority 签名私钥对上述字段的签名）。
- 控制消息：仅 `SCM_CREDENTIALS`。不得再次传递 FD。
- 发送者身份、进程实例与帧验证阶段的 `poll` 观察：子进程必须按第 6.7.2 节，在接收与帧验证阶段对照已持有的启动器 `pidfd`、发送时 `SCM_CREDENTIALS` 与 `S` 中强制的启动器实例字段重新验证，并按第 5.4.1 节用 `poll` / `ppoll` 观察该 `pidfd` 在该次调用返回时的状态。不得沿用 AUTHORITY 当时的一次检查来覆盖 COMMIT，不得把排队 COMMIT 或一次成功的 `poll` 当作方案 B 线性化，不得在启动器未干净释放提交权之前进入 `PRODUCTION_ACTIVE`。
- 完整性：第 6.12 节规范编码与签名、`key_id`、nonce、`authority_id`、启动实例、阶段、反重放、第 6.13 节时间有效性。
- 成功转换：子进程进入 `COMMIT_VERIFIED`，发送 `COMMIT_VERIFIED_READY`，并仅在观察到方案 B 干净释放之后将本地状态记为 `PRODUCTION_ACTIVE`。
- 失败：`ABORTED`，销毁已准备的 Runtime，不得激活。

本协议不把 COMMIT_ACK 作为生产激活门禁。启动器可以在发送 COMMIT 之后继续观察子进程 `pidfd` 或等待可选的运维通知，但那不是线性化点，也不是未来存活保证。缺少 COMMIT_ACK 不得导致子进程回滚一个已经完成线性化的 PRODUCTION_ACTIVE。

### 6.4 步骤、系统调用与核验

**步骤 1。启动器记录自身实例，准备通道，并派生目标进程。**

启动器在取得 Deployment Credential 与签名私钥、并且在把控制权交给任何应用模块之前：

1. 读取并记录 `boot_id`、`launcher_pid_hint`、`launcher_starttime`、`launcher_uid`、`launcher_gid`。打开启动器自身 `pidfd`。创建 Commit Authority `memfd`，初始化进程共享健壮互斥量并立即加锁以保留提交权，记录 `commit_auth_memfd_inode`。
2. 调用 `socketpair(AF_UNIX, SOCK_SEQPACKET, 0, sv)`。不可用则 fail-closed。
3. 对两端调用 `fstat`，记录 `launcher_socket_inode` 与 `child_socket_inode`。确认二者不同，否则 fail-closed。
4. 按 6.1 设置 `FD_CLOEXEC` 与固定 FD 编号。
5. 主路径调用 `clone3(CLONE_PIDFD)` 派生目标子进程并原子获得子进程 `pidfd`。仅当第 5.8 节 fallback 前提全部满足时，才允许 `fork` + 立即 `pidfd_open`。失败则 fail-closed，不得用 PID 继续。
6. 读取并记录子进程的 `child_starttime`、`child_pid_hint`，以及预期的降权后 `child_uid` / `child_gid`。
7. 父进程关闭子进程端 FD。
8. 子进程关闭启动器端 FD，完成向应用用户的降权，并 `exec` 官方启动入口。启动器在 `exec` 边界剥离恶意 preload（ADR-BA-08），并清理 FD 表。

此时尚未存在生产身份，也尚未发送 Authority。状态仍为 `UNTRUSTED`。

**步骤 2。官方启动路径在任何普通应用模块运行之前发送 HELLO。**

官方启动入口（`dist/official-start.js` 或其不可公开的内部例程）是进程入口，不是应用 `main`。它：

1. 只使用固定编号上的协议 FD；缺失、非 `AF_UNIX` `SOCK_SEQPACKET` socket 或无法 `fstat` 则 fail-closed。
2. 设置并核实 `SO_PASSCRED`。
3. 读取 `boot_id`、`/proc/self/stat` 的 `starttime`、`pid_hint`、本地 inode、解析后的官方入口与 `dist/process-trust.js` URL。
4. 生成 `child_nonce`。
5. 调用 `sendmsg` 发送 HELLO。内核附着发送时 `SCM_CREDENTIALS`。

公开 API 不得发送 HELLO，不得完成握手，不得进行首次装配。

**步骤 3。启动器接收 HELLO，验证的是消息发送方与子进程实例，而不是 FD 创建者。**

启动器对启动器端设置并核实 `SO_PASSCRED`，`recvmsg` 读取恰好一个 HELLO 帧及其 `SCM_CREDENTIALS`。按第 5.9 节拒绝截断、缺失或非法控制消息。然后必须**全部**通过：

1. 帧格式、版本、长度合法；`child_nonce` 熵足够且非全零。
2. `SCM_CREDENTIALS.pid` 等于通过子进程 `pidfd` 解析出的当前子进程 PID，而不是仅仅等于创建时记下的数字，也不是 `SO_PEERCRED.pid`。
3. 该 PID 对应进程的 `starttime` 与 `boot_id` 等于创建时记录值；HELLO 载荷中的 `boot_id` / `child_starttime` 也必须与记录值一致。
4. `SCM_CREDENTIALS` 的 real `uid` / `gid` 等于预期的降权子进程 UID / GID。
5. HELLO 中的 `child_local_inode` 必须等于创建时记录的**子进程端** inode，而不是启动器端 inode。
6. `intended_official_entry` 与 Canonical Process Trust Module URL / realpath 必须与本次启动计划一致。
7. 发送方必须是子进程 `pidfd` 指向的那个实例。任何其他进程发来的消息，即使它持有复制或转交的 FD，都必须拒绝。

启动器在此步骤**不得**使用 `SO_PEERCRED` 作为上述任何一项的充分依据。

任一不匹配：fail-closed，不发送 AUTHORITY 帧，关闭协议 FD，不建立生产身份，无 Runtime，无持久化副作用。子进程因超时、EOF 或错误而 `ABORTED`。

**步骤 4。仅在 HELLO 验证通过后，启动器发送 AUTHORITY 帧。**

启动器构造第 8 节的 `S` 与 AUTHORITY 帧，用签名私钥封印，然后 `sendmsg` 发送，并在同一消息中通过 `SCM_RIGHTS` 传递启动器 `pidfd`。内核附着启动器在发送时的 `SCM_CREDENTIALS`。子进程不能持有 Deployment Credential 或签名私钥。启动器进入 `AUTHORITY_ISSUED`。

**步骤 5。子进程验证 AUTHORITY 帧。**

子进程 `recvmsg` 读取恰好一个完整帧及其发送时 `SCM_CREDENTIALS` 与启动器 `pidfd`，并**全部**通过下列检查后才可发送 ACK：

1. **发送时凭据（主要身份）。** `SCM_CREDENTIALS` 的 real `uid` / `gid` 必须等于部署安装的预期启动器 UID / GID（与官方验证公钥一同由 Trusted Deployment Control Principal 安装，不得来自环境变量或 argv），并等于帧内 `S.launcher_uid` / `S.launcher_gid`。
2. **启动器进程实例（强制，且独立于上一款）。** 必须收到恰好一个可识别的启动器 `pidfd`。`SCM_CREDENTIALS.pid` 必须等于该 `pidfd` 解析出的 PID。该实例的 `starttime` 必须等于 `S.launcher_starttime`（强制，不可选）。`boot_id` 必须一致。**即使** `SCM_CREDENTIALS.pid` 在数值上等于 `SO_PEERCRED.pid`，也不得省略本款。
3. **`SO_PEERCRED`（仅次要）。** 可以检查该对是在启动器 UID、创建时启动器 PID 下建立的。它不证明谁发送了当前帧，不证明发送者仍是原始实例，也不能单独构成接受条件。
4. **封印。** 使用官方、只读、root 所有或镜像不可变路径上的验证公钥，按 `key_id` 验证 `seal`。`key_id` 未知或已撤销则拒绝。密钥路径由部署安装，不得来自环境变量或 argv。
5. **inode 角色。** 子进程对自己协议 FD 的 `fstat` 本地 inode 必须等于帧内标注的 `child_socket_inode`。帧内 `launcher_socket_inode` 必须存在且与 `child_socket_inode` 不同。子进程不得假设两端共享一个 inode，也不得用启动器端 inode 冒充本地 inode。
6. **启动实例与入口。** 帧内 `S` 的 `boot_id`、`child_starttime`、`child_uid` / `child_gid` 与本进程一致；`intended_official_entry` 与 Canonical Process Trust Module URL 与本进程解析结果一致。
7. **时效与一次性。** 按第 6.13 节验证 `issued_at_boottime_ns` / `expires_at_boottime_ns` 与 `boot_id`；`launcher_nonce` 与 `authority_id` 合法；尚未消费；通道未关闭。
8. `hello_binding` 按第 6.12 节计算并与 `child_nonce` 及已验证 HELLO 字段一致，防止把给另一次 HELLO 的帧接到本次通道。编码必须为 CDE。

任一失败：fail-closed，不发送成功 ACK，不消费，不装配，不建立生产身份。验证通过后，子进程进入 `AUTHORITY_VERIFIED`。

**步骤 6。子进程发送 ACK，进入 `ACK_SENT`；启动器按与 HELLO 相同的严格规则核验 ACK。**

子进程在 `AUTHORITY_VERIFIED` 下 `sendmsg(ACK)` 成功后进入 `ACK_SENT`。ACK 成功只允许启动器继续等待 ASSEMBLY_READY。启动器此时**不得**关闭协议通道，**不得**把 ACK 当作消费证明、装配证明或最终提交。本步骤结束时，子进程不得尚未发送 ACK 就开始消费，也不得把发送 ACK 与消费写成同一步。

**步骤 7。AUTHORITY_CONSUMPTION（子进程本地）。**

只有处于 `ACK_SENT` 时，官方启动路径才允许消费 Authority。消费必须在 Canonical Process Trust Module 的模块私有同步临界区内完成，标记“本启动实例已消费”，使同一帧不能被再次消费。消费失败则 `ABORTED`。消费成功进入 `AUTHORITY_CONSUMED`。此时仍不得建立生产身份，不得对生产开放，不得产生必须推迟的副作用。

**步骤 8。ASSEMBLY_PREPARE（子进程本地）。**

只有处于 `AUTHORITY_CONSUMED` 时，才允许构造 Trusted Runtime Assembly，并准备所需可信服务与 Runtime 依赖。本阶段允许和禁止的副作用见第 6.10 节。准备失败、或准备过程试图跨越最终提交门禁，一律 `ABORTED`，并销毁任何已部分构造的对象。准备成功的含义是第 6.7.1 节列出的全部证明义务已经满足，状态进入 `ASSEMBLY_PREPARED`。此时仍不得把“已构造 Runtime 对象”当成生产激活。

**步骤 9。子进程发送 ASSEMBLY_READY。**

子进程按第 6.7.1 节发送。发送后进入 `ASSEMBLY_READY_SENT`，等待 COMMIT。若在超时窗口内未收到合法 COMMIT，或收到 EOF / 错误 / 非法帧，进入 `ABORTED` 并销毁已准备的 Runtime。

**步骤 10。启动器验证 ASSEMBLY_READY，并仅在全部验证成功后发送 COMMIT。**

启动器必须：验证 ASSEMBLY_READY 的发送者身份；验证发送者对应的子进程 `pidfd` 实例仍然是原实例；确认握手上下文、nonce、启动实例和 `authority_id` 一致。然后按第 6.7.2 节签发并发送 COMMIT。任一失败：不发送 COMMIT，`ABORTED`。

**步骤 11。子进程验证 COMMIT 帧，发送 `COMMIT_VERIFIED_READY`；启动器释放提交权以完成线性化。**

子进程必须按第 6.7.2 节验证 COMMIT 帧，包括第 5.4.1 节 `poll` 观察与第 6.12、6.13 节的编码和时间检查。全部成功后进入 `COMMIT_VERIFIED`，发送 `COMMIT_VERIFIED_READY`，然后带超时等待 Commit Authority。启动器在验证该 READY 后，将 `commit_word` 写为 `RELEASED` 并解锁互斥量。**该解锁是最终提交的唯一线性化点。** 子进程加锁返回 0（不是 `EOWNERDEAD`）且绑定一致后，将本地状态记为 `PRODUCTION_ACTIVE`，建立 Production Identity，并对生产开放 Runtime。若接收、帧验证或提交权释放之前启动器已退出，或 `poll` / 提交权观察不能完成或得到 `EOWNERDEAD`，必须 `ABORTED`，不得激活。不得把最后一次成功 `poll` 之后的本地存储当作线性化点。只有在线性化点被观察之后，才允许对生产请求开放 Runtime，才允许第 6.10 节中必须推迟的副作用。

**步骤 12。关闭。**

进入 `PRODUCTION_ACTIVE` 或 `ABORTED` 后，双方关闭协议 FD，解除 Commit Authority 映射并关闭 memfd，清除内存中的 nonce 与未消费帧，设置 `FD_CLOEXEC`，关闭持有的对端 `pidfd`（子进程关闭启动器 `pidfd`；启动器按回收策略以 `waitid(P_PIDFD)` 处理子进程 `pidfd`）。公开 API 仍是 attach-or-refuse，不能完成握手，也不能完成首次装配。

### 6.5 子进程如何验证启动器（摘要）

- 用 **发送时** `SCM_CREDENTIALS` 验证 AUTHORITY 与 COMMIT 的发送方 real UID/GID。
- 用随 AUTHORITY 传入并继续持有的启动器 `pidfd`，把发送时 PID 绑定到原始启动器进程实例，并强制核验 `launcher_starttime`、`boot_id` 与 `S` 中的启动器 UID/GID。对 COMMIT，还必须在接收与帧验证阶段按第 5.4.1 节用 `poll` / `ppoll` 观察该 `pidfd` 在该次调用返回时的状态（第 6.7.2 节）。该观察不是线性化。进入 `PRODUCTION_ACTIVE` 必须再按第 6.7.3 节观察提交权被干净释放。
- 不得把 `SCM_CREDENTIALS.pid == SO_PEERCRED.pid` 当作实例证明。
- 用官方验证公钥按 `key_id` 验证签名；子进程自己没有铸造密钥。签名成功不是存活证明。
- 用帧内 `S` 验证预期官方启动入口、Canonical Process Trust Module 身份、角色标注的 inode、两端进程实例、nonce、`authority_id`，并按第 6.13 节验证时间有效性。
- `SO_PEERCRED` 只作创建时次要检查。
- 不得凭 env、argv、PID 相等或“拿到了一个 FD”接受该帧。
- 对 COMMIT 必须重新执行发送者身份与启动器进程实例验证，必须完成第 5.4.1 节 `poll` 观察与第 6.12 节规范编码与签名验证，并确认状态机允许提交、消息未被重放或跨启动实例使用。排队 COMMIT 与一次成功的 `poll` 都不是充分的线性化；不得在提交权被干净释放之前进入 `PRODUCTION_ACTIVE`，不得用缓存身份、`waitid` 或 signal 0 替代观察。

### 6.6 启动器如何验证子进程（摘要）

- 用 **发送时** `SCM_CREDENTIALS` 验证 HELLO、ACK、ASSEMBLY_READY 的发送方。
- 通过 `clone3(CLONE_PIDFD)`（或满足前提的 fallback）得到的子进程 `pidfd`，把 `SCM_CREDENTIALS.pid` 绑定到本次派生的进程实例，再核对强制的 `child_starttime` 与 `boot_id`，以及握手时预期的子进程 real UID/GID。
- 核验 HELLO 中的启动实例信息：子进程本地 inode 必须等于创建时的子进程端 inode，入口与模块 URL 必须等于启动计划。
- 拒绝任何其他进程发送的消息，即使其持有复制或转交的 FD。
- 不得使用 `SO_PEERCRED`、不得仅凭 PID 相等、不得仅凭继承 FD 存在来建立该身份。
- 对 ACK 与 ASSEMBLY_READY 都必须重新验证，不得把一次检查延伸为后续时间窗口的持续保证。
- 只有 ASSEMBLY_READY 全部验证成功后，才发送 COMMIT。

### 6.7 ASSEMBLY_READY 与 COMMIT 的精确定义

#### 6.7.1 ASSEMBLY_READY

子进程只有在能够同时证明下列全部事实时，才允许发送 ASSEMBLY_READY：

1. Authority 已验证（`AUTHORITY_VERIFIED` 已经成立过）并且已经在本启动实例被一次性消费（`AUTHORITY_CONSUMED`）。
2. 所需可信服务和 Runtime 依赖已完成准备，且这些准备没有违反第 6.10 节的副作用门禁。
3. Runtime Assembly 已成功构造并封存为模块私有对象。
4. 尚未向生产请求开放（没有开始 listen，没有 accept，没有向外部暴露生产服务）。
5. 尚未产生未经最终提交授权的生产副作用（见第 6.10 节）。

若其中任何一项不能证明，必须进入 `ABORTED` 并销毁已准备对象，而不是发送 ASSEMBLY_READY。发送 ASSEMBLY_READY 之后、COMMIT 被接受之前，子进程仍必须维持上述 4、5 两项。

#### 6.7.2 COMMIT

**第六轮修订说明（§6.7.2）：** 本款只规定 COMMIT **帧**的发送前提与接收验证。第五轮把“两次 pidfd 检查 + Child 本地原子切换”写进本款作为 Route A 存活证明与线性化程序，现予废止。帧验证成功只使子进程进入 `COMMIT_VERIFIED`，还不是 `PRODUCTION_ACTIVE`。进入 `PRODUCTION_ACTIVE` 的唯一机制见第 6.7.3 节方案 B。Child 在本款中对启动器 `pidfd` 的观察强制使用第 5.4.1 节的 `poll` / `ppoll`，不得使用 `waitid(P_PIDFD)` 或 `pidfd_send_signal(..., 0)`。

启动器必须在发送 COMMIT 之前全部做到：

1. 验证 ASSEMBLY_READY 的消息发送者身份（发送时 `SCM_CREDENTIALS`）。
2. 验证发送者对应的子进程 `pidfd` 进程实例，包括强制的 `child_starttime`、`boot_id` 与 UID/GID，并按第 5.3、5.4.1 节用 `poll` / `ppoll` 确认该 `pidfd` 在发送前仍然指向尚未成为 zombie、也尚未被 reap 的原子进程实例。
3. 确认握手上下文、`launcher_nonce`、`child_nonce`、启动实例 `S`（含 `commit_auth_memfd_inode`）和 `authority_id` 一致。
4. 确认 `assembly_ready_binding` 等于对已验证 ASSEMBLY_READY 规范字节（第 6.12 节）计算的绑定值。
5. 按第 6.13 节确认时间有效性仍然成立。
6. 确认自己仍然持有 Commit Authority 互斥量，尚未解锁。
7. 仅在以上全部成功后，使用 Authority 签名私钥按第 6.12 节签发并发送 COMMIT。发送 COMMIT **不是**线性化，也不是释放提交权。

子进程必须在把 COMMIT 帧当作有效载荷接受并进入 `COMMIT_VERIFIED` 之前全部做到，且下列检查属于同一验证过程。任何一项失败或结果存在歧义，都必须拒绝该帧并进入 `ABORTED`，且不得请求启动器释放提交权：

1. 验证 COMMIT 的消息发送者身份（该次 `recvmsg` 由内核附着的发送时 `SCM_CREDENTIALS`）。缺少、重复、不可解析或不匹配的 `SCM_CREDENTIALS` 一律拒绝。
2. 确认该发送者与先前已经验证过的启动器实例一致：`SCM_CREDENTIALS` 的 real UID/GID 与 PID 提示必须与已绑定的 `S.launcher_uid` / `S.launcher_gid` / `S.launcher_pid_hint` 一致，并与 AUTHORITY 阶段记录的发送者身份一致。
3. **第 5.4.1 节 `poll` / `ppoll` 观察（强制，且仅为 L-verify）。** 必须在 `recvmsg` 返回后立即对已持有的启动器 `pidfd` 做一次超时为 0 的 `poll` 或 `ppoll`，并在完成全部其余帧验证、发送 `COMMIT_VERIFIED_READY` 之前再做一次。两次观察都必须符合第 5.4.1 节“Running”行（返回 0，`revents == 0`）。若出现 `POLLIN`（zombie）、`POLLHUP`（已 reap）、`POLLERR`、`POLLNVAL`、无效 FD、系统调用失败或任何歧义，必须失败关闭。**这两次 `poll` 与随后的任何本地存储都不是跨进程原子操作，也不是方案 B 线性化。** 若两次 `poll` 之间启动器退出，第二次观察必须失败关闭；不得声称把第二次检查“再提前一行”就能消除剩余窗口。该窗口内若启动器在持有提交权期间退出，方案 B 依赖随后的 `EOWNERDEAD` 或超时来阻止激活，而不是依赖这次 `poll` 去回溯已经无法检测的退出。
4. 结合已绑定的启动器 PID 提示、强制 `launcher_starttime`、`boot_id`、UID/GID、socket endpoint inode、`commit_auth_memfd_inode`、`nonce`、`authority_id` 和启动实例 `S`，进行一致性验证。`pidfd` 解析出的 PID 必须仍与发送时 `SCM_CREDENTIALS.pid` 一致，且 `starttime` / `boot_id` 仍与 `S` 一致。
5. 验证 COMMIT 对应当前握手的 `launcher_nonce`、`child_nonce` 和 `authority_id`，并与 `S` 一致；`assembly_ready_binding` 匹配；规范编码与封印按第 6.12 节通过；`key_id` 已知且未撤销。
6. 验证状态机当前处于 `ASSEMBLY_READY_SENT`，因而允许进入 `COMMIT_VERIFIED`。
7. 验证消息未被重放，也未被跨启动实例使用。
8. 按第 6.13 节确认时间有效性在接收与帧验证阶段仍然成立。

下列替代不得用于第 5.4.1 节观察，更不得作为进入 `PRODUCTION_ACTIVE` 的充分条件：

- 缓存的 PID 数字或历史 `starttime`；
- 已退出进程的退出状态、`wait` 记录或僵尸元数据；把 zombie 当成“仍存活”；
- `waitid(P_PIDFD, …)`（对 Child 检查父进程启动器既不适用，也禁止作为激活条件）；
- `pidfd_send_signal(pidfd, 0, …)` 或 `kill(..., 0)` 的成功（可与 zombie 并存，见 `kill(2)` / `pidfd_send_signal(2)`）；
- 普通日志、审计记录或“启动器曾经 `sendmsg` 成功”；
- 仅发送时 `SCM_CREDENTIALS`（它证明发送时刻的身份，不证明接收与线性化时刻仍然存活）；
- `SO_PEERCRED`、socket 尚未 EOF、对 `pidfd` 的过期一次性检查结果；
- 最后一次成功 `poll` 之后的 Child 本地原子存储。

**不得**将“启动器曾经发送过 COMMIT”解释为“子进程可以在启动器退出后继续接受 COMMIT 并进入 `PRODUCTION_ACTIVE`”，包括接受已进入 `SOCK_SEQPACKET` 内核队列、但在接收、帧验证或提交权释放时启动器已经退出的 COMMIT。

COMMIT 帧验证成功只允许进入 `COMMIT_VERIFIED`。缺少 COMMIT、COMMIT 帧验证失败、第 5.4.1 节观察失败、或方案 B 提交权未能被干净释放，都不得进入生产激活。

#### 6.7.3 方案 B：Commit Authority Object 与跨进程提交协议（第六轮正式语义）

本节给出方案 B 的可执行定义。它是第 6.7.2 节在“COMMIT 帧验证通过之后，如何进入 `PRODUCTION_ACTIVE`”上的唯一允许机制。第五轮“两次 `pidfd` 检查后由 Child 本地原子切换”的程序作废。

##### 6.7.3.1 对象布局与生命周期

Commit Authority Object 是一块由启动器 `memfd_create(2)` 创建、双方以 `MAP_SHARED` 映射的内存。建议（实现可调整布局但语义不得削弱）包含：

- 魔数与版本（固定常量，不匹配则拒绝）；
- 一个 `pthread_mutex_t`，属性必须同时为 `PTHREAD_PROCESS_SHARED` 与 `PTHREAD_MUTEX_ROBUST`；
- 一个 `commit_word`（初始为 `UNRELEASED`；仅允许由持有该互斥量的启动器在解锁**之前**以 release 语义写为 `RELEASED`，并写入与本次 COMMIT 绑定的 `authority_id` / nonce 摘要）；
- 可选的只读副本槽，不得替代线上 COSE 签名的 COMMIT 帧。

启动器在创建 `socketpair` 之前创建该 memfd、完成映射与互斥量初始化，并立即加锁以**保留提交权**。该 memfd 的 `st_dev` + `st_ino` 记为 `commit_auth_memfd_inode`，写入 `S`，并作为 CBOR 键 30 出现在 AUTHORITY、COMMIT 与 `COMMIT_VERIFIED_READY` 中。

AUTHORITY 的 `SCM_RIGHTS` 必须恰好按固定顺序传递两个 FD：

1. 启动器 `pidfd`；
2. Commit Authority `memfd`。

缺失、多余、顺序错误、`MSG_CTRUNC`、FD 类型无法识别、memfd inode 与封印不一致，一律失败关闭。COMMIT 不得再次传递 FD。Child 不得把该 memfd 再传递给其他进程。双方在进入 `PRODUCTION_ACTIVE` 或 `ABORTED` 之后关闭各自的 memfd 副本并解除映射；启动器在终态后销毁其创建者侧引用。不得泄漏到无超时的等待或未关闭的映射。

Child 在验证 AUTHORITY 时必须：确认映射大小与魔数；确认 inode 与 `S` 一致；确认互斥量处于“被他方持有”的状态（例如 `pthread_mutex_trylock` 得到 `EBUSY`，或等价的只读观察）。Child 在 `COMMIT_VERIFIED` 之前禁止以“激活”为目的加锁。

##### 6.7.3.2 提交权、证明与线性化

- **保留提交权：** 启动器从初始化加锁起，到成功解锁止，一直是所有者。
- **释放提交权（唯一线性化点）：** 启动器仅在下列全部成立后才允许解锁：已发送合法 COMMIT；已接收并按第 6.6 节同类规则验证 `COMMIT_VERIFIED_READY`（发送时 `SCM_CREDENTIALS`、子进程 `pidfd` 实例、nonce、`authority_id`、`S`、键 30 inode、规范编码与时间有效性）；已将 `commit_word` 写为 `RELEASED`。成功的 `pthread_mutex_unlock` 即进入 `PRODUCTION_ACTIVE` 的协议线性化。该操作只能由活着的所有者执行。
- **Child 取得合法观察权：** 在 `COMMIT_VERIFIED` 之后发送 `COMMIT_VERIFIED_READY`，然后带超时加锁。返回 0 且 `commit_word == RELEASED` 且摘要与已验证 COMMIT 一致：Child 可将本地状态记为 `PRODUCTION_ACTIVE`，并允许对生产开放 Runtime。这是对已发生线性化的观察，不是第二次线性化。返回 `EOWNERDEAD` / `ENOTRECOVERABLE`、超时、`commit_word` 仍为 `UNRELEASED`、摘要不匹配或任何歧义：`ABORTED`。观察到 `EOWNERDEAD` 时禁止 `pthread_mutex_consistent` 后当作成功提交。

##### 6.7.3.3 消息时序

合法正向路径（省略更早的 HELLO / AUTHORITY / ACK / 消费 / 准备，那些步骤不变）：

```mermaid
sequenceDiagram
    autonumber
    participant L as Launcher
    participant K as Kernel
    participant C as Child
    L->>L: memfd + robust mutex; lock (hold commit authority)
    L->>C: AUTHORITY + SCM_RIGHTS(pidfd, memfd)
    C->>C: verify AUTHORITY; map memfd; confirm mutex held by other
    C->>L: ACK
    C->>C: consume; prepare Runtime (not open to production)
    C->>L: ASSEMBLY_READY
    L->>C: COMMIT (SCM_CREDENTIALS only; no FD)
    C->>C: verify COMMIT frame; poll launcher pidfd per §5.4.1
    Note over C: COMMIT_VERIFIED (not production-usable)
    C->>L: COMMIT_VERIFIED_READY
    C->>K: timed lock on robust mutex
    L->>L: write commit_word=RELEASED
    L->>K: pthread_mutex_unlock
    Note over L,K: LINEARIZATION to PRODUCTION_ACTIVE<br/>possible only while launcher is the living owner
    K-->>C: lock returns 0 (not EOWNERDEAD)
    C->>C: record local PRODUCTION_ACTIVE; open Runtime
    L-->>C: later exit does not revoke (XT-07-D / DT-06-04)
```

核心竞态（启动器在 Child 已收到 COMMIT 之后、线性化之前退出）必须失败关闭：

```mermaid
sequenceDiagram
    autonumber
    participant L as Launcher
    participant K as Kernel
    participant C as Child
    L->>C: COMMIT
    C->>C: recvmsg + frame verify; COMMIT_VERIFIED
    C->>L: COMMIT_VERIFIED_READY
    C->>K: timed lock (waiting)
    L--xK: exit / crash / kill while still holding mutex
    K->>K: do_exit walks robust list; set FUTEX_OWNER_DIED; wake waiter
    K-->>C: pthread_mutex_lock returns EOWNERDEAD
    C->>C: ABORTED; destroy prepared Runtime
    Note over C: must not call pthread_mutex_consistent to accept
```

排队 COMMIT 在启动器死后被读到，仍然不得激活（XT-07-B）：

```mermaid
sequenceDiagram
    autonumber
    participant L as Launcher
    participant Q as SOCK_SEQPACKET queue
    participant C as Child
    L->>Q: sendmsg(COMMIT) succeeds
    L--xL: exit before child recvmsg
    C->>Q: recvmsg returns the queued COMMIT
    C->>C: credentials/signature may look historically valid
    C->>C: poll shows POLLIN or POLLHUP, or later lock gets EOWNERDEAD
    C->>C: ABORTED; no PRODUCTION_ACTIVE
```

##### 6.7.3.4 故障矩阵（启动器生命周期 × Child 状态）

下表与第 6.9、6.9.1 节一致。方案 B 的新增列是提交权对象的内核可观察结果。

| 启动器行为 | Child 当时所处阶段 | 提交权 / 内核可观察结果 | 协议状态 | Production Identity | Runtime 对生产开放 | 持久化副作用 |
|---|---|---|---|---|---|---|
| 在最终 COMMIT 消息发送前退出（含 HELLO 前至 ASSEMBLY_READY 后） | `UNTRUSTED` … `ASSEMBLY_READY_SENT` | 互斥量仍被持有；随后 `EOWNERDEAD` 或 `poll` 为 `POLLIN`/`POLLHUP`；或等待 COMMIT 超时 / EOF | `ABORTED` | 否 | 否 | 否 |
| `sendmsg(COMMIT)` 成功后、Child `recvmsg` 返回前退出 | `ASSEMBLY_READY_SENT`；消息可能在内核队列中 | 队列中的帧仍可被读出；`pidfd poll` 不得为“存活”；互斥量未被干净解锁 | 即使读到帧也必须 `ABORTED` | 否 | 否 | 否 |
| Child 已 `recvmsg(COMMIT)`、帧验证完成前退出 | 验证中 | 有效性无法完成；`poll` 失败关闭或随后 `EOWNERDEAD` | `ABORTED` | 否 | 否 | 否 |
| Child 已进入 `COMMIT_VERIFIED` 并已发送 `COMMIT_VERIFIED_READY`，启动器尚未解锁即退出 | 等待提交权释放（核心竞态） | `FUTEX_OWNER_DIED` → `EOWNERDEAD`（或超时失败关闭） | `ABORTED` | 否 | 否 | 否 |
| 启动器已成功解锁（线性化已发生），Child 尚未完成本地观察即启动器退出 | 观察中 | 互斥量已是干净释放；随后 `poll` 可见死亡，但这是线性化之后 | Child 干净加锁成功后进入 `PRODUCTION_ACTIVE`；不得因随后死亡而 `ABORTED` | 是（线性化已发生） | 仅在 Child 完成本地观察并开放之后 | 仅在开放之后 |
| Child 已完成本地观察并处于 `PRODUCTION_ACTIVE` 后启动器退出 | `PRODUCTION_ACTIVE` | 任意 | 保持 `PRODUCTION_ACTIVE`，不撤销 | 是 | 是（已激活） | 是（已激活后的生产操作） |
| 重复、延迟、重放的 COMMIT 或 `COMMIT_VERIFIED_READY`，或把 memfd / 协议 FD 转交给另一进程 | 任一非允许状态，或第二次提交 | 不得第二次解锁；不得在错误状态加锁成功后激活；他进程的映射或 inode 不匹配 | 拒绝；未线性化则 `ABORTED`；已线性化则保持原终态且不得第二个 Assembly | 最多一次，且仅原实例的合法线性化 | 同上 | 重放路径不得新增 |
| 启动器在解锁前阻塞（`SIGSTOP`、cgroup freezer）或通信中断 | `COMMIT_VERIFIED`，正在限时等待 | 互斥量仍被持有；等待超时 | `ABORTED` | 否 | 否 | 否 |
| Child 在发送 `COMMIT_VERIFIED_READY` 之后、观察到解锁之前崩溃 | 启动器可能尚未或已经解锁 | 若尚未解锁：启动器不得在观察到子进程 `pidfd` 退出后仍解锁以“代为激活”；若已经解锁：没有仍在运行的进程持有可使用的生产身份，且不得已有持久化副作用 | 启动器 `ABORTED` 或进入仅回收；不得留下可复用半提交 | 否（无活进程可用） | 否 | 否 |
| Child 试图用 `waitid(P_PIDFD)` 检查启动器 | 任一验证点 | 不适用 / 禁止路径 | `ABORTED`，不得激活 | 否 | 否 | 否 |
| Child 试图用 `pidfd_send_signal(..., 0)` 作为存活证明 | 任一验证点 | 即使系统调用成功（含 zombie）也不得当作依据 | `ABORTED`，不得获得 Production Authority | 否 | 否 | 否 |
| `pidfd poll` 返回 `POLLHUP`、`POLLERR`、无效 FD 或系统调用错误（尚未线性化） | 验证或等待中 | 按第 5.4.1 节 | `ABORTED` | 否 | 否 | 否 |
| 健壮 list 损坏，解锁既未发生，`EOWNERDEAD` 也未到达 | 限时等待 | 超时 | `ABORTED`（不得无限等待） | 否 | 否 | 否 |

##### 6.7.3.5 死锁、无界等待与资源释放

- **禁止的等待顺序：** Child 不得在发送 `COMMIT_VERIFIED_READY` 之前以激活为目的阻塞在互斥量上。启动器不得在解锁之后再等待一个作为激活门禁的 Child ACK。本协议不把 `COMMIT_ACK` 作为线性化或回滚条件。
- **必须的超时：** Child 对互斥量的等待、启动器对 `COMMIT_VERIFIED_READY` 的等待，都必须受第 6.13 节剩余有效期与一个明确上限约束。超时失败关闭。禁止无限等待。
- **资源：** 所有路径（成功、`ABORTED`、任一方崩溃）都必须关闭协议 FD、pidfd、memfd，解除映射，并避免泄漏测试控制 FD 到发布构建。启动器对子进程的回收使用合法的 `waitid(P_PIDFD)`（这是父等待子，见第 5.4.1 节）。
- **PID / TID 复用：** 健壮 futex 的所有者字段是 TID 与 `FUTEX_OWNER_DIED` 位，对象本身由 memfd inode 绑定到本次 `S`。不得以 PID 数字相等接受另一个提交权对象。
- **重复解锁 / 重复加锁：** 启动器对已解锁互斥量再次解锁是协议错误，必须忽略并不得产生第二次线性化。Child 在已 `PRODUCTION_ACTIVE` 或 `ABORTED` 后再次加锁不得改变终态。

##### 6.7.3.6 `COMMIT_VERIFIED_READY` 消息

- 方向：Child → 启动器。
- 发送前提：状态为 `COMMIT_VERIFIED`；第 6.7.2 节第 1–8 项（帧验证，含第 5.4.1 节 `poll` 观察）已全部成功；尚未对生产开放。
- 字段：`type = COMMIT_VERIFIED_READY`；`version`；`child_nonce`；`launcher_nonce`；`authority_id`；`commit_auth_memfd_inode`（键 30）；`commit_verified_binding`（键 31，对已验证 COMMIT 规范字节的绑定）。
- 控制消息：仅 `SCM_CREDENTIALS`。不得传递 FD。
- 启动器验证失败则不得解锁，进入 `ABORTED`。
- 该消息不是线性化点，也不是 ACK 的替代。它只是把“Child 已完成帧验证、请求启动器释放提交权”通知给仍活着的启动器。

### 6.8 最终提交的线性化点

**第六轮修订说明（§6.8）：** ADR-BA-10 保留：ACK 不是激活许可；唯一线性化点是进入 `PRODUCTION_ACTIVE`。本款废止第五轮把该进入动作写成“Child 完成含第二次 pidfd 检查的验证，并在同一模块私有临界区内本地切换”的实现方式。新的实现方式由方案 B（第 6.7.3 节、ADR-BA-17）给出。继续拒绝“启动器退出后仍可接受已排队 COMMIT”。不承诺线性化点之后的持续存活。

最终提交的唯一线性化点是：**启动器在已经发送合法 COMMIT、并且已经接收并验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的 Commit Authority 所有者，成功执行 `pthread_mutex_unlock`（或等价的健壮 futex 解锁）的那一时刻。** 该操作只能由活着的所有者执行。启动器在持有期间退出、崩溃或被杀死，内核在 `do_exit()` 时于 futex 字上设置 `FUTEX_OWNER_DIED`，Child 观察到 `EOWNERDEAD`（或超时），不得进入 `PRODUCTION_ACTIVE`。

子进程把本地协议状态记为 `PRODUCTION_ACTIVE`、建立 Production Identity、并对生产开放 Runtime，必须发生在它以返回值 0（不是 `EOWNERDEAD`）加锁并核对 `commit_word == RELEASED` 之后。这些步骤是对已经发生的线性化的观察与副作用门禁，**不是第二个线性化点**，也**不得**被写成“Child 执行本地存储时启动器仍然存活”的证明。

在该线性化时刻之前：Production Identity 不得建立；Runtime 不得对生产开放；不得产生第 6.10 节必须推迟的持久化副作用。

在该线性化时刻之后：生产激活在协议意义上已经发生。启动器随后退出、崩溃或关闭通道，不得再被解释为“本次生产激活无效”。若 Child 在观察完成前崩溃，则没有仍在运行的进程持有可使用的生产身份，且不得已经产生那些必须推迟的持久化副作用。

本协议明确区分四个事实：

- **事实 A：** 方案 B 线性化点已过去，COMMIT 已被接受，协议状态为 `PRODUCTION_ACTIVE`。
- **事实 B：** 启动器在线性化点之后仍然存活。
- **事实 C（L-verify）：** 在 COMMIT 帧被接收时，以及在发送 `COMMIT_VERIFIED_READY` 之前的帧验证窗口内，对启动器 `pidfd` 的 `poll` / `ppoll` 按第 5.4.1 节显示 Running。这是现存活观察，不是跨进程原子绑定，也不是事实 A。
- **事实 D（L-linearize）：** 启动器在执行提交权解锁时仍然是活着的所有者。方案 B 把事实 A 建立在事实 D 上。

协议可以证明事实 A 与事实 D。协议把事实 C 规定为进入 `COMMIT_VERIFIED` 的必要条件，它是对**已经发生的帧验证窗口**的现存活证明，不是对“本地存储那一行”或未来窗口的承诺。协议不能，也不得承诺证明事实 B。`SCM_CREDENTIALS`、`SO_PEERCRED`、EOF、`poll`、对 `pidfd` 的一次性存活检查、`waitid(P_PIDFD)` 或 `pidfd_send_signal(..., 0)`，都不能被写成覆盖线性化点之后的持续存活保证，也都不能单独构成事实 A。

启动器在 `sendmsg(COMMIT)` 成功之后，不能单凭该成功证明事实 A：消息可能仍在内核队列中；若启动器在解锁提交权之前退出，则子进程必须 `ABORTED`。若子进程在接收前超时、自身退出，或在帧验证 / 等待解锁期间退出，同样没有可使用的生产身份。这是协调者侧无法完全消除的**观察不确定性**：启动器不能仅凭发送成功或仅凭自己已经解锁，就知道对端是否已经开放 Runtime。该不确定性不得被解释为子进程可以在启动器已死且提交权未被干净释放时，接受队列中的 COMMIT 并激活。处理原则是：

- 没有事实 A，就没有生产激活；
- 没有事实 D（启动器未在活着时干净释放提交权），就没有事实 A；
- 没有事实 C，不得进入 `COMMIT_VERIFIED`，因而启动器不得释放提交权，没有事实 A；
- 有事实 A，就不因启动器随后死亡而撤销。

运维观察应以子进程是否真正进入生产服务为准，而不是以启动器是否发送过 COMMIT 为准。

### 6.9 退出语义

**第六轮修订说明（§6.9）：** 启动器在方案 B 线性化（成功解锁 Commit Authority）之前退出，一律不得激活，即使 COMMIT 已在内核队列中，即使 Child 已经完成最后一次成功 `poll`，即使 Child 已经进入 `COMMIT_VERIFIED`。只有解锁已经发生之后的启动器退出，才不撤销生产激活。

下表覆盖必须分析的退出情形。除非另有说明，“重试”只允许 Supervisor 发起一次全新的启动实例（新的 socketpair、新的 `S`、新的 nonce、新的 `authority_id`），不得重用旧帧。

| 情形 | Production Identity | Runtime 对生产开放 | Store / SQL Client / Migration 等持久化副作用 | 已准备 Runtime | 是否允许重试 | 部分初始化 |
|---|---|---|---|---|---|---|
| 启动器在 HELLO 前退出 | 否 | 否 | 否 | 尚不存在，无需销毁 | 允许全新实例 | 子进程因 EOF/超时 `ABORTED`，不留下生产状态 |
| 启动器在 AUTHORITY 交付后、ACK 前退出 | 否 | 否 | 否 | 不得进入准备；若已收到帧但未完成验证，不得消费 | 允许全新实例 | 未完成的验证帧必须丢弃 |
| 启动器在 ACK 后、消费或装配准备期间、ASSEMBLY_READY 前退出 | 否 | 否 | 否 | 若已进入准备，必须销毁 | 允许全新实例 | 消费标记可存在于将要退出的子进程内，但该进程不得激活；不得留下可被公开 API 继续使用的半开状态 |
| 启动器在 ASSEMBLY_READY 后、COMMIT 发送前退出 | 否 | 否 | 否 | 必须销毁 | 允许全新实例 | 子进程等待 COMMIT 超时或读到 EOF 后 `ABORTED` |
| 启动器已发送 COMMIT，子进程的 `recvmsg` 尚未返回（消息可能仍在内核队列中） | 否。即使随后读到该帧，也必须因第 5.4.1 节 `poll` 失败和/或提交权 `EOWNERDEAD` 而拒绝 | 否 | 否 | 必须销毁 | 允许全新实例 | 不得“猜”已经激活，也不得因“启动器曾经发送过”而接受 |
| 启动器在子进程 `recvmsg(COMMIT)` 已返回、但帧验证（含第 5.4.1 节 `poll`）尚未完成时退出 | 否。无法完成有效性验证，必须 `ABORTED` | 否 | 否 | 必须销毁 | 允许全新实例 | 不得使用接收前缓存的历史身份、`waitid` 或 signal 0 完成验证 |
| 启动器在 COMMIT 帧验证过程中退出，导致第 5.4.1 节观察或一致性验证不能完成 | 否 | 否 | 否 | 必须销毁 | 允许全新实例 | 结果歧义视为失败 |
| 启动器在 Child 已进入 `COMMIT_VERIFIED`、已发送 `COMMIT_VERIFIED_READY`，但提交权尚未解锁时退出（核心竞态） | 否。必须观察到 `EOWNERDEAD` 或超时后 `ABORTED` | 否 | 否 | 必须销毁 | 允许全新实例 | 不得把最后一次成功 `poll` 当作已经线性化 |
| 启动器已成功解锁提交权（线性化已发生），Child 尚未完成本地观察即启动器退出 | 是（事实 A 已成立）。Child 干净加锁后完成本地记录；不得因随后死亡而 `ABORTED` | 允许（在 Child 完成观察并开放之后） | 允许（仅在开放之后） | 已成为或将成为生产 Runtime，不得因启动器随后退出而销毁 | 不适用握手重试 | 无协议级部分初始化 |
| 子进程已观察到方案 B 线性化并处于 `PRODUCTION_ACTIVE` 之后，启动器再退出 | 是。启动器随后死亡不撤销事实 A | 允许 | 允许（作为已激活的生产进程） | 已成为生产 Runtime，不得因启动器退出而销毁 | 不适用握手重试 | 无协议级部分初始化；此后按普通生产进程崩溃恢复处理 |
| 子进程在 COMMIT 接收前退出 | 否 | 否 | 否 | 必须随进程销毁；启动器观察到子进程 `pidfd` 退出后 `ABORTED`，不得再期待激活 | 允许全新实例 | 若 COMMIT 已在队列中但接收者已死，消息被丢弃，无生产状态残留 |
| 子进程在 COMMIT 帧验证期间、或在提交权被解锁之前退出 | 否。验证未完成，或线性化尚未发生，视同未被接受；启动器不得再解锁以代为激活 | 否 | 否 | 必须销毁（进程退出即释放）；不得留下可复用的半提交磁盘状态 | 允许全新实例 | 实现必须保证未观察到干净释放时不能写出生产身份 |
| 子进程在生产激活后退出 | 该进程上的生产身份随进程结束；这是普通进程退出，不是握手失败 | 服务停止 | 激活后已经发生的副作用按普通生产恢复处理；不得把它们当作“未授权的握手副作用” | 随进程结束 | 由 Supervisor 按生产重启策略发起全新实例 | 激活后的持久化是生产数据，不是握手残留 |

启动器在 AUTHORITY 交付后退出、或在 ACK 后退出，第三轮曾留下“只要本地还能继续消费与装配即可激活”的空间。第四轮已关闭该空间：没有被接受的 COMMIT，就不能激活。第五轮意图上关闭了“COMMIT 已排队、启动器已退出、子进程稍后读取即可激活”的空间，但其 poll+CAS 机制不足以关闭“最后一次成功 poll 之后、本地切换之前”的窗口。第六轮以方案 B 关闭该窗口：只有启动器活着时成功解锁提交权，才能线性化。

### 6.9.1 启动器退出时序 × 子进程状态 × 是否允许激活

下表是第 6.9 节的决策压缩表，供审查与测试对照。凡与第 6.7.2、6.7.3、6.8、6.9 节冲突的其它措辞，以本表与方案 B 为准。完整矩阵亦见第 6.7.3.4 节。

| 启动器退出时序 | 子进程当时或随后所处状态 | 是否允许建立 Production Identity / 进入 PRODUCTION_ACTIVE | 是否允许 Runtime 对生产开放 | 是否允许持久化副作用 |
|---|---|---|---|---|
| HELLO 发送前 | `UNTRUSTED` | 否，`ABORTED` | 否 | 否 |
| AUTHORITY 已交付，ACK 未发送 | `AUTHORITY_ISSUED` 或验证中 | 否，`ABORTED` | 否 | 否 |
| ACK 已发送，尚未消费 | `ACK_SENT` | 否，`ABORTED` | 否 | 否 |
| 已消费或准备中，尚未发送 ASSEMBLY_READY | `AUTHORITY_CONSUMED` 或准备中 | 否，`ABORTED`；销毁部分对象 | 否 | 否 |
| ASSEMBLY_READY 已发送，COMMIT 尚未发出 | `ASSEMBLY_READY_SENT` | 否，`ABORTED`；销毁已准备 Runtime | 否 | 否 |
| COMMIT 已 `sendmsg` 成功，子进程尚未完成本次 `recvmsg` | `ASSEMBLY_READY_SENT` | 否，`ABORTED`。队列中的 COMMIT 必须被拒绝 | 否 | 否 |
| 子进程已收到 COMMIT 字节，帧验证（含第 5.4.1 节 `poll`）尚未完成 | `ASSEMBLY_READY_SENT` | 否，`ABORTED` | 否 | 否 |
| 已进入 `COMMIT_VERIFIED`，`COMMIT_VERIFIED_READY` 已发送或可发送，提交权尚未解锁 | `COMMIT_VERIFIED` | 否。必须 `ABORTED`，视同未被接受。这是核心竞态，方案 B 以 `EOWNERDEAD` 或超时关闭 | 否 | 否 |
| 提交权已解锁（线性化已发生），Child 尚未完成本地观察 | 观察中 | 是（事实 A 已成立）。随后退出不撤销；Child 应完成干净观察后开放 Runtime | 仅在观察完成后 | 仅在开放之后 |
| 已完成本地观察 | `PRODUCTION_ACTIVE` | 是。退出不撤销 | 是（已激活） | 是（已激活后的生产操作） |

### 6.10 副作用隔离

生产副作用类别与门禁如下。PREPARED 指 `AUTHORITY_CONSUMED` 至 `ASSEMBLY_READY_SENT`（含等待 COMMIT）的窗口。COMMIT 之后指线性化点已经过去。

| 类别 | PREPARED 阶段 | COMMIT 之后 |
|---|---|---|
| 纯内存准备（构造对象、加载非秘密配置、分配结构、封存模块私有 Assembly） | 允许 | 允许继续持有 |
| 只读连接准备（打开真正只读、且不会留下应用级持久状态的探测或元数据读取，例如读取 schema 版本以决定“将要”迁移什么） | 仅当可以实现为无应用级持久化副作用时允许。若客户端库无法保证只读，则必须推迟 | 允许 |
| 数据库连接创建 | 仅允许创建、认证并保持空闲的连接，且不得在其上执行 DDL/DML、不得获取会跨越失败窗口的持久 advisory lock、不得写入会话级应用状态。若某驱动一连接即产生不可撤销的应用写入，则整个连接创建必须推迟到 COMMIT 之后 | 允许建立并使用生产连接 |
| Schema Migration | 禁止 | 允许，且仅在 PRODUCTION_ACTIVE 之后 |
| Store 写入 | 禁止 | 允许 |
| Journal / Outbox 写入 | 禁止 | 允许 |
| 外部服务调用 | 禁止产生副作用的调用（注册、发消息、扣减、创建租约、写入远程状态）。纯只读、失败可忽略、且不创建远程会话状态的探活若无法避免，必须在设计实现时单独评审；默认推迟 | 允许按生产路径调用 |
| Runtime 对外监听或接受请求 | 禁止 | 允许 |

若某项初始化本身无法在无副作用状态下完成，必须采用下列隔离策略之一，不得用模糊表述绕过最终提交门禁：

1. 把该初始化整体推迟到线性化点之后；或
2. 将其限制在可撤销、不持久、不对生产可见的范围内，并在 `ABORTED` 时明确撤销或丢弃；或
3. 若既不能推迟也不能无副作用完成，则该依赖不得在生产建立路径中使用，装配准备必须失败并 `ABORTED`。

官方 `serve` listen、接受流量、Migration、Store 写入、Journal/Outbox 与有副作用的 CLI，一律属于第 3 类中不可放行到 PREPARED 的项，必须推迟。

### 6.11 失败动作

下列任一情形都必须 fail-closed，进入 `ABORTED`，且生产身份不得被标记为已建立：

- 系统调用失败、通道 EOF、超时、`MSG_TRUNC`、`MSG_CTRUNC`、版本不识别、超长帧
- `SCM_CREDENTIALS` 缺失、重复、不可解析，或与预期发送方实例不一致
- 非法 ancillary data，或 AUTHORITY 上启动器 `pidfd` / Commit Authority `memfd` 缺失、多余、顺序错误或无法识别
- 子进程或启动器 `pidfd` 无法解析、对端已退出、或与发送方 PID 不一致
- `boot_id` / 任一端 `starttime` / inode 角色 / 入口 / 模块 URL / UID/GID 不匹配
- 封印校验失败、`key_id` 未知或已撤销、官方验证公钥不可读或不可信
- 重复或乱序消息，或在错误阶段收到帧
- COMMIT 被篡改、跨 nonce 重放、跨启动实例重放
- 启动器在方案 B 线性化点之前退出，包括：COMMIT 尚未发出、COMMIT 已发出但子进程尚未完成接收与帧验证、帧验证过程中退出、或已进入 `COMMIT_VERIFIED` 但提交权尚未被干净释放
- COMMIT 接收或帧验证时启动器 `pidfd` 按第 5.4.1 节显示 zombie / 已 reap / 错误、发送者不一致、凭据缺失，或验证结果存在歧义
- 提交权加锁返回 `EOWNERDEAD` / `ENOTRECOVERABLE`、超时、`commit_word` 不一致，或 Child 使用 `waitid(P_PIDFD)` / `pidfd_send_signal(..., 0)` 作为激活条件
- 规范编码失败、非 CDE、绑定不匹配、未知或已撤销 `key_id`
- 时间有效性无法可靠验证，包括时钟读取失败、回拨、过期或 `boot_id` 不一致
- 公开 API 试图发起或完成握手
- `SOCK_SEQPACKET`、`clone3`/`pidfd` 或第 5.8 节前提不可用

失败时不得降级到 `NODE_ENV` 或 `COGNIWEAVE_RUNTIME_MODE`，不得接受调用方自声明 Principal 或注入的 Provider / Store，不得通过普通 non-production 路径继续生产 Store 操作，必须销毁已准备但未提交的 Runtime。

---

### 6.12 签名与绑定的规范字节编码

**第五轮修订说明（§6.12）：** 本款为新增。锁定确定性编码，废除第四轮未定义的“规范化加密哈希 / 规范化编码”表述。对应 ADR-BA-14。

本协议不使用“canonical JSON”，也不接受未指明标准与版本的“deterministic serialization”。所有被签名字段、以及 `hello_binding`、`consumption_binding`、`assembly_prepare_binding`、`assembly_ready_binding` 的输入，必须使用下列锁定方案计算。不同字段排列、不同 Unicode 表示、重复字段、未知字段或不同序列化结果，不得产生可被接受的等价签名输入。验证方必须拒绝一切非规范编码。

#### 6.12.1 锁定的标准与限制

1. **载荷与绑定输入的编码标准：** RFC 8949 Concise Binary Object Representation (CBOR)，并强制采用 RFC 8949 **§4.2.1 Core Deterministic Encoding Requirements (CDE)**。适用限制如下，比纯 CDE 更严，违反任一限制的字节串必须在验证时拒绝：
   - 只允许定长（definite-length）编码；禁止 indefinite-length 的 bstr、tstr、array、map 以及 break 码。
   - 禁止浮点数（major type 7 的浮点简单值与 IEEE 754 半/单/双精度）。禁止 `undefined`。禁止 CBOR tag（major type 6）出现在本协议 statement / binding 对象内；COSE 包装层的 tag 只允许出现在第 6.12.5 节规定的位置。
   - 禁止 simple values，唯一例外是本协议明确声明某字段可空时允许 `null`（simple value 22）。本协议当前定义的全部必选与可选字段均不可空；因此 statement 与 binding 对象内禁止出现 `null`。
   - map 只允许整数键（major type 0 的无符号整数，且键值 ≥ 1）。禁止字符串键、负整数键、bstr 键或混合键类型。
   - 整数必须使用 CDE 最短形式。本协议中的计数、PID 提示、`starttime`、设备号、inode、纳秒时间戳一律编码为无符号整数（major type 0），并且必须能在 uint64 中精确表示；超出 uint64 或不满足最短形式的编码必须拒绝。禁止以 bstr 重新包装这些整数，除非该字段被明确声明为 bstr（例如 nonce、摘要、`key_id`）。
   - 文本字符串必须是合法 UTF-8，并必须已经是 Unicode Normalization Form C（NFC，UAX #15）。禁止未配对代理项、非字符码位以及非 NFC 字节。解码后若 NFC 再规范化结果与原码位序列不同，必须拒绝。
   - array 必须定长，元素顺序具有语义，不得排序或去重。
   - map 必须定长，键必须按 CDE 规则（即编码后键字节的字典序，对本协议的正整数键而言即键值升序）出现，且每个键至多一次。
2. **签名包装标准：** RFC 9052 CBOR Object Signing and Encryption (COSE)，使用 `COSE_Sign1`（CBOR tag 18）。算法为 EdDSA / Ed25519，COSE `alg` 值为 `-8`。签名方案为 RFC 8032 PureEdDSA（Ed25519），内部使用 SHA-512；禁止 Ed25519ph，禁止 Ed25519ctx，禁止把应用层预哈希当作 Ed25519 输入的替代。
3. **绑定摘要算法：** SHA-256（FIPS 180-4 / RFC 6234），输出 32 字节，在 CBOR 中编码为 bstr。算法标识在文档与实现中固定为 `SHA-256`；绑定值本身不携带算法名，算法由本 ADR 锁定，不得由消息字段选择。

#### 6.12.2 字段标识、顺序与对象结构

每个协议 statement 是一个 CBOR map。字段标识是下表中的整数键。同一语义字段在所有线上帧中使用同一键号。发送方必须按键升序编码；验证方不得依赖输入顺序“碰巧正确”，而必须在解码后按第 6.12.6 节做规范再编码比较。不得把 `S` 再封装为带字符串键的嵌套对象；`S` 的字段平坦地出现在 AUTHORITY 与 COMMIT 的 statement map 中。绑定输入 map 使用第 6.12.4 节自己的键空间，不得与本表混淆。

共享字段键（线上 statement；某帧未列出的键必须缺席，出现则为未知键，必须拒绝）：

| 键 | 字段 | CBOR 类型 | 出现于 |
|---|---|---|---|
| 1 | `type` | tstr，取值仅为 `HELLO`、`AUTHORITY`、`ACK`、`ASSEMBLY_READY`、`COMMIT`、`COMMIT_VERIFIED_READY` | 全部线上帧 |
| 2 | `version` | uint，本版本锁定为 `1` | 全部线上帧 |
| 3 | `boot_id` | tstr，小写十六进制 UUID 文本，8-4-4-4-12 | HELLO、AUTHORITY、COMMIT |
| 4 | `child_starttime` | uint | HELLO、AUTHORITY、COMMIT |
| 5 | `child_pid_hint` | uint | HELLO、AUTHORITY、COMMIT |
| 6 | `child_local_inode` | 定长 array，恰好两个 uint：`st_dev`、`st_ino` | 仅 HELLO。必须等于创建时记录的 `child_socket_inode` |
| 7 | `intended_official_entry` | tstr，NFC | HELLO、AUTHORITY |
| 8 | `canonical_process_trust_module_url` | tstr，NFC | HELLO、AUTHORITY |
| 9 | `child_nonce` | bstr，恰好 32 字节 | HELLO、AUTHORITY、ACK、ASSEMBLY_READY、COMMIT |
| 10 | `launcher_nonce` | bstr，恰好 32 字节 | AUTHORITY、ACK、ASSEMBLY_READY、COMMIT |
| 11 | `authority_id` | bstr，恰好 16 字节 | AUTHORITY、ACK、ASSEMBLY_READY、COMMIT |
| 12 | `launcher_pid_hint` | uint | AUTHORITY、COMMIT |
| 13 | `launcher_starttime` | uint | AUTHORITY、COMMIT |
| 14 | `launcher_uid` | uint，real UID | AUTHORITY、COMMIT |
| 15 | `launcher_gid` | uint，real GID | AUTHORITY、COMMIT |
| 16 | `child_uid` | uint，real UID | AUTHORITY、COMMIT |
| 17 | `child_gid` | uint，real GID | AUTHORITY、COMMIT |
| 18 | `launcher_socket_inode` | 定长 array `[st_dev, st_ino]`，两个 uint | AUTHORITY、COMMIT |
| 19 | `child_socket_inode` | 定长 array `[st_dev, st_ino]`，两个 uint | AUTHORITY、COMMIT |
| 20 | `hello_binding` | bstr，恰好 32 字节 | AUTHORITY；ACK 中可选且若出现必须等于已计算值 |
| 21 | `consumption_binding` | bstr，恰好 32 字节 | ASSEMBLY_READY |
| 22 | `assembly_prepare_binding` | bstr，恰好 32 字节 | ASSEMBLY_READY |
| 23 | `assembly_ready_binding` | bstr，恰好 32 字节 | COMMIT |
| 24 | `key_id` | bstr，恰好 32 字节 | AUTHORITY、COMMIT |
| 25 | `issued_at_boottime_ns` | uint | AUTHORITY、COMMIT |
| 26 | `expires_at_boottime_ns` | uint | AUTHORITY、COMMIT |
| 27 | `issued_at_utc` | tstr，RFC 3339 | 可选，仅 AUTHORITY 或 COMMIT；不参与有效性判定，但一旦出现必须计入签名输入 |
| 28 | `not_open_to_production` | uint，必须为 `1` | ASSEMBLY_READY |
| 29 | `no_unauthorized_side_effects` | uint，必须为 `1` | ASSEMBLY_READY |
| 30 | `commit_auth_memfd_inode` | 定长 array `[st_dev, st_ino]`，两个 uint | AUTHORITY、COMMIT、`COMMIT_VERIFIED_READY` |
| 31 | `commit_verified_binding` | bstr，恰好 32 字节 | 仅 `COMMIT_VERIFIED_READY` |

各帧的必选键如下。未列出的键不得出现，否则按未知字段拒绝。

- HELLO：1–9。
- AUTHORITY：1–5、7–20、24–26、30；27 可选。`seal` 不是 statement map 的一部分，而是外层 `COSE_Sign1` 签名。
- ACK：1、2、9–11；20 可选。不得包含可重放的明文 Authority，也不得使用未规定的确认摘要格式。
- ASSEMBLY_READY：1、2、9–11、21、22、28、29。键 28 与 29 必须为 1，否则拒绝。
- COMMIT：1–5、9–19、23–26、30；27 可选。`seal` 位于外层 `COSE_Sign1`。COMMIT 必须包含完整的 `S` 标识字段（键 3–5 与 12–19、键 30 的 memfd inode，以及键 9–11 的 nonce 与 `authority_id`）。
- `COMMIT_VERIFIED_READY`：1、2、9–11、30、31。不得包含 `seal` 明文私钥材料，不得传递 FD。

inode 两端不得省略 `st_dev`。UID/GID 取值是 real UID/GID。不得再把字段键留给“实现附录”另行决定。

#### 6.12.3 可选字段、缺失、重复与未知字段

- **可选字段：** 只有被本节明确列为可选的字段才可以缺席。缺席的表示法是：该键完全从 map 中省略。禁止用 `null`、空 bstr、空 tstr 或零值表示“缺席”，除非该字段被另行定义为以空值承载语义。
- **必选字段缺失：** 拒绝。
- **重复键：** 拒绝。解码器不得静默保留第一个或最后一个。
- **未知键：** 拒绝。本协议采用封闭字段集，不得忽略未知字段后再验签。
- **类型不匹配、长度不匹配、flag 取值非法：** 拒绝。

#### 6.12.4 绑定值的精确输入

四个绑定值都等于 `SHA-256(CDE(binding_map))`，其中 `binding_map` 是按下表键编码的 CBOR map。绑定计算结果是 32 字节 bstr。发送方与验证方必须对同一字段集独立计算并比较；不得信任对端送来的绑定值而不再计算。

**`hello_binding`** 的 `binding_map` 键：`1` = tstr `"HELLO"`；`2` = `boot_id`；`3` = `child_starttime`；`4` = `child_pid_hint`；`5` = `child_local_inode`；`6` = `intended_official_entry`；`7` = `canonical_process_trust_module_url`；`8` = `child_nonce`。

**`consumption_binding`** 的 `binding_map` 键：`1` = tstr `"CONSUMPTION"`；`2` = `authority_id`；`3` = `launcher_nonce`；`4` = `child_nonce`；`5` = `boot_id`；`6` = `child_starttime`；`7` = `launcher_starttime`；`8` = uint `1`（表示已在本启动实例一次性消费）。不得包含 Authority 明文或密钥。

**`assembly_prepare_binding`** 的 `binding_map` 键：`1` = tstr `"ASSEMBLY_PREPARE"`；`2` = `authority_id`；`3` = `launcher_nonce`；`4` = `child_nonce`；`5` = 已封存 Runtime Assembly 的模块私有身份摘要（32 字节 bstr，对不包含秘密的装配标识做 SHA-256；不得把密钥、连接串或用户数据纳入）；`6` = 未开放生产标志 uint `1`；`7` = 无未授权持久化副作用标志 uint `1`。

**`assembly_ready_binding`** 的 `binding_map` 键：`1` = tstr `"ASSEMBLY_READY"`；`2` = `authority_id`；`3` = `launcher_nonce`；`4` = `child_nonce`；`5` = `consumption_binding`；`6` = `assembly_prepare_binding`；`7` = 未开放生产标志 uint `1`；`8` = 无未授权持久化副作用标志 uint `1`。

若用于计算绑定的任一输入字段缺失、非规范或标志不为 1，必须失败，不得发出或接受对应消息。

#### 6.12.5 被签名字节范围与 `key_id`

AUTHORITY 与 COMMIT 的签名输入是 RFC 9052 §4.4 定义的 `Sig_structure`，编码为 CBOR array：

```
["Signature1", protected, external_aad, payload]
```

其中：

- `protected` 是受保护头的 CDE 字节。受保护头本身是一个 CBOR map，必须包含：键 `1`（COSE `alg`）= 整数 `-8`；键 `4`（COSE `kid`）= `key_id` 的 32 字节 bstr。禁止把 `alg` 或 `kid` 只放在未保护头中。禁止未保护头出现 `alg`。未保护头若存在，不得包含与受保护头冲突的键，且本协议建议未保护头为空 map 并在验证时要求为空。
- `external_aad` 必须是长度为 0 的 bstr。出现非空外部附加数据必须拒绝。
- `payload` 必须是 AUTHORITY 或 COMMIT 的 statement map 的 **CDE 字节**（attached payload，不是 detached）。验证方必须要求 `COSE_Sign1` 的 payload 与独立再编码的 statement 字节全等。

`key_id` 编码与核验规则：

- `key_id` 必须是恰好 32 字节的 bstr，等于对 RFC 8032 32 字节 Ed25519 公钥原始编码做 SHA-256 的结果。
- 比较必须是字节全等，不得做十六进制大小写折叠以外的任何文本解释；线上字段不得使用十六进制 tstr 代替 bstr。
- 未知、长度错误或已撤销的 `key_id` 必须拒绝。
- 验证公钥的安装与撤销见第 7.8 节。

#### 6.12.6 验证时的非规范拒绝

验证方对任何 statement、binding 输入或 `COSE_Sign1` 的 payload / `Sig_structure` / 受保护头必须：

1. 以拒绝非良构、重复键、不定长、tag（除外层 tag 18）、浮点与禁简单值的严格解码器解码；
2. 按本节封闭字段集检查缺失、未知、类型与长度；
3. 对文本字段执行 NFC 复核；
4. 将该对象按 CDE 再编码，要求与收到的对应字节区间**完全相等**；
5. 然后才计算绑定或验证 Ed25519 签名。

再编码不相等，视为非规范编码，必须拒绝，即使某种宽松解码器能得到“看起来相同”的值。禁止接受多种等价编码。

### 6.13 时间语义

**第五轮修订说明（§6.13）：** 本款为新增。锁定 `issued_at` / `expires_at` 及相关时效字段的时钟、`boot_id` 范围、异常处理与检查点。对应 ADR-BA-16。

#### 6.13.1 时钟与共享基准

- **有效性判定时钟：** Linux `CLOCK_BOOTTIME`，以纳秒表示的 uint64。该时钟是**内核范围、同一启动内跨进程共享**的单调时钟：同一 `boot_id` 下，启动器与子进程对 `clock_gettime(CLOCK_BOOTTIME)` 的读数在内核提供的精度内可比较。本设计把这一共享语义明确写死；不得在未声明共享基准的情况下比较“某个进程自己的单调计数器”。
- **不得**使用 `CLOCK_REALTIME` / 墙钟作为接受、拒绝或过期的判定依据。墙钟可写入可选审计字段 `issued_at_utc`，仅供日志与运维，不进入有效性不等式。
- **不得**使用 `CLOCK_MONOTONIC` 作为本协议的有效性时钟。Linux 上 `CLOCK_MONOTONIC` 在系统挂起期间不推进，可能在休眠后不适当地延长握手窗口。`CLOCK_BOOTTIME` 包含挂起时间，短时握手在长时间休眠后应当过期。
- **`boot_id` 绑定：** 所有 boottime 值只在与它们一同封印或记录的 `boot_id` 相等、且与本进程当前读取的 `/proc/sys/kernel/random/boot_id` 相等时才可比较。`boot_id` 变化或不相等，旧的 `issued_at_boottime_ns` / `expires_at_boottime_ns` 立即无效。
- **禁止跨启动比较：** 不得将不同 `boot_id`、不同主机、或不同时钟源的时间值直接比较。
- 进程重启产生新的启动实例 `S`；旧 Authority、旧时间窗与旧 nonce 全部失效。

本设计锁定的握手窗口长度为 `expires_at_boottime_ns - issued_at_boottime_ns`，必须为正，且不得超过 `30_000_000_000` 纳秒（30 秒）。推荐签发窗口为 30 秒。部署不得通过配置扩大到超过该上限；不得省略过期字段。

#### 6.13.2 有效性不等式与检查点

记 `now` 为检查方在该检查点成功读取的 `CLOCK_BOOTTIME` 纳秒值。Authority / COMMIT 被接受，当且仅当同时成立：

- 当前 `boot_id` 与封印中的 `boot_id` 字节级相等；
- `issued_at_boottime_ns ≤ now ≤ expires_at_boottime_ns`；
- `issued_at_boottime_ns < expires_at_boottime_ns`；
- 窗口长度不超过上限。

必须在下列检查点执行完整有效性验证；任一检查点失败则进入 `ABORTED`：

1. 子进程验证 AUTHORITY 时；
2. 启动器验证 ACK 时（防止已过期的握手继续）；
3. 子进程开始消费前，以及完成消费时；
4. 子进程发送 ASSEMBLY_READY 前；
5. 启动器验证 ASSEMBLY_READY 时，以及签发 COMMIT 前；
6. 子进程接收 COMMIT 后、帧验证期间（与第 5.4.1 节 `poll` 观察处于同一验证过程），发送 `COMMIT_VERIFIED_READY` 之前，以及等待提交权释放的整个超时期间。提交权等待必须使用不可回拨的时钟（`CLOCK_MONOTONIC` 或与第 6.13.1 节一致的、绑定同一 `boot_id` 的 `CLOCK_BOOTTIME`），不得以 `CLOCK_REALTIME` 作为唯一超时依据。超时必须失败关闭。

#### 6.13.3 异常与失败关闭

下列任一情形必须失败关闭，不得试图“校正”时间后再接受：

- `clock_gettime(CLOCK_BOOTTIME)` 失败，或返回值无法表示为 uint64 纳秒；
- 无法读取或解析当前 `boot_id`；
- 当前 `boot_id` 与 `S` / 帧内 `boot_id` 不一致，包括一次 reboot 之后；
- `now < issued_at_boottime_ns`（相对本握手的回拨或时钟源异常）；
- 同一进程内 `now` 小于该进程在本握手中先前记录的 `last_observed_boottime_ns`（本进程观察回拨）；
- `now > expires_at_boottime_ns`（过期，包括因休眠 / 挂起导致 `CLOCK_BOOTTIME` 跨越窗口）；
- 窗口长度非法或超过上限；
- 字段缺失、非规范编码或类型错误。

NTP 或 `settimeofday` 对 `CLOCK_REALTIME` 的跳变不影响有效性判定。休眠恢复由 `CLOCK_BOOTTIME` 计入，超时则失败。无法可靠验证时间有效性时，一律失败关闭。

## 7. Authority 完整生命周期

锁定链在第三轮基础上补齐最终提交，不重新开放架构决策：

```
Trusted Deployment Authority
        → Launcher Authorization
        → Process-bound Authority Delivery
        → Verification
        → Single Consumption
        → Runtime Assembly Prepare
        → Final Commit
        → Production Activation
        → Authority Closure
```

Verification 与 Single Consumption 不得合并。Runtime Assembly Prepare 不得与 Production Activation 合并。Final Commit 与 Production Activation 以第 6.8 节线性化点为准。

### 7.1 Trusted Deployment Authority

- 创建主体：Trusted Deployment Control Principal 在部署时配置 Deployment Credential，安装 Authority 签名私钥与官方验证公钥，并把凭据交给 Supervisor 的凭据机制。
- 交付主体：Supervisor（`LoadCredential`、密钥卷、匿名 FD）。
- 接收主体：仅官方启动器进程。
- 验证主体：启动器确认自己能够按部署契约打开凭据与签名私钥；失败则拒绝启动目标 Node 进程。
- 消费主体：启动器只使用该凭据授权本次签发，不得把它或签名私钥写入环境、argv、日志、审计或应用可访问文件系统，也不得把它交给子进程。
- 失效条件：凭据轮换、权限错误、文件不可读、Supervisor 未注入、对应 `key_id` 已撤销。
- 重放保护：Deployment Credential 不是一次性应用层令牌；它的保护靠 OS 权限与轮换。一次性语义在 Bootstrap Authority 的 `nonce` / `authority_id` / `S` 上实施。
- 错误处理：启动器失败退出，不启动应用，不建立生产身份。

### 7.2 Launcher Authorization

- 创建主体：官方启动器在确认 Deployment Credential 与签名私钥可用后，为即将启动的目标进程生成高熵 `launcher_nonce`、`authority_id` 与启动实例意图（目标官方入口、Canonical Process Trust Module、SDK 主版本、短时间窗）。
- 交付 / 接收：尚不交给应用。启动器先记录自身启动实例并打开自身 `pidfd`，再按第 6 节创建 `socketpair`，记录两端 inode，按第 5.8 节获得子进程 `pidfd` 并记录子进程实例。
- 错误处理：任何铸造前失败都不得留下半开通道或明文 nonce 文件。

### 7.3 Process-bound Authority Delivery

交付过程就是第 6 节步骤 1–5 的双向握手前半段：

- 创建 / 交付主体：已取得 Deployment Credential 的官方启动器。它只在 HELLO 的发送方与子进程实例验证通过之后才发送封印的 AUTHORITY 帧，并附带启动器 `pidfd`。
- 接收主体：本次子进程 `pidfd` 绑定的、已 exec 官方启动入口的目标子进程。其他持有复制或转交 FD 的进程不是合法接收 / 发送主体。
- 绑定对象：第 8 节定义的启动实例标识 `S`、预期官方启动入口、以及目标 SDK 的 Canonical Process Trust Module（解析后的模块 URL / realpath）。不以 PID 单独作为安全身份。
- 跨进程转交：帧绑定 `S`；通道是匿名的，不写入磁盘；启动器父进程在子进程创建后立即关闭子进程端 FD；终态后双方关闭；`FD_CLOEXEC` 防止意外继承。即使另一进程读到已发送的合法帧，也不得在与 `S` 不一致的进程实例中消费或激活。
- 失效条件：握手超时、发送方身份不匹配、启动器或子进程实例不匹配、inode 角色不匹配、入口或模块 URL 不匹配、时间窗过期、帧格式非法、`key_id` 未知或已撤销、启动器在线性化点前退出且 COMMIT 未被接受。
- 错误处理：fail-closed，关闭 FD，不进入装配准备，不建立生产身份。

### 7.4 Verification

- 验证主体：
  - 启动器验证 HELLO、ACK、ASSEMBLY_READY 的发送方与子进程实例，见 6.6。
  - 仅官方启动路径（`dist/official-start.js` 及其不可公开的内部例程）验证 AUTHORITY 与 COMMIT，见 6.5。公开 SDK 模块不得暴露可调用的验证-并-首次消费 API。
- 子进程侧 AUTHORITY 校验失败条件（任一即拒绝）：无协议 FD / `MSG_TRUNC` / `MSG_CTRUNC` / 非法控制消息；版本不识别；nonce 熵不足或全零；时间窗过期；发送时凭据失败；启动器 `pidfd` 或 `launcher_starttime` 失败；次要的创建时凭据与预期启动器不符；`S` 与当前观察不符；预期入口或 process-trust 模块 URL 不符；签名失败或 `key_id` 未知/已撤销；通道已关闭或已被标记消费。
- `COGNIWEAVE_BOOTSTRAP_AUTHORITY_ID` 即使存在，也只用于审计标签，不参与校验等式，也不得替代 `authority_id`。
- nonce 不得写入 `process.env`、argv、日志、审计或磁盘。
- 验证成功不等于已消费，不等于已准备，不等于已激活，不等于启动器仍然存活。

### 7.5 Single Consumption

- 消费主体：仅官方启动路径，且必须发生在 `ACK_SENT` 之后、装配准备之前。处于 `AUTHORITY_VERIFIED` 但尚未进入 `ACK_SENT` 时不得消费。
- 一次性：Canonical Process Trust Module 以模块私有状态标记“本启动实例已消费”。同一帧第二次读取、并发消费、或在其它 bundle 实例中消费，都必须失败。把合法 Authority 帧重新提交给原进程或转交给另一进程，也必须失败。
- 并发：消费与随后的装配准备、最终提交必须在模块私有的同步临界区内按状态机串行化；失败者看不到半装配或半激活状态。
- 错误处理：消费失败则不得进入装配准备，不得建立生产身份，不得留下可重放的明文。
- 消费成功仍不是生产激活。

### 7.6 Runtime Assembly Prepare

- 准备主体：同一官方启动路径，在普通应用模块执行之前。
- 成功前提：AUTHORITY 已在本进程实例被成功消费。在此之前不得构造可被误认为已激活的生产 Runtime。
- 成功：封存 Trusted Runtime Assembly，但仍停留在 `ASSEMBLY_PREPARED`。此时可签发仅用于内部准备的、不能对外生效的临时结构，不得签发可被公开 API 当成“已建立生产身份”使用的许可。
- 失败：见第 15 节。验证或消费已通过但准备失败，仍必须 fail-closed，必须销毁已部分构造的对象，不得留下可用的生产 Runtime，不得降级为普通 non-production 再接受调用方注入。

### 7.7 Final Commit、Production Activation 与 Authority Closure

- 最终提交主体：启动器在验证 ASSEMBLY_READY 后签发 COMMIT；子进程验证并接受 COMMIT。
- 生产激活主体：仅官方启动路径，且仅在第 6.8 节线性化点之后。激活时建立 Production Identity，允许 Runtime 对生产开放，允许第 6.10 节中推迟的副作用，然后才进入官方 `serve` listen 或再加载应用入口。
- 关闭：无论激活成功还是 `ABORTED`，都必须关闭协议 FD，清除内存中的 nonce、`child_nonce` 与未消费帧，对残留 FD 设置 `FD_CLOEXEC`，关闭持有的启动器 `pidfd`，并在 Canonical Process Trust Module 中标记 consumed / closed / aborted 或 production-active。通道不可被普通模块再次消费，也不可被孙进程继承。
- Authority 的明确失效时间：一次性、绑定本次启动实例 `S`、受第 6.13 节 30 秒上限约束的短时窗、在成功消费且完成线性化、关闭、时间无效、`boot_id` 变化、或启动器在 COMMIT 被接收并完成验证之前退出之后立即无效。按方案 B，启动器退出后即使队列中仍有 COMMIT，只要提交权未被干净释放，该 Authority 也不得再被用来激活。进程崩溃或重复启动必须由 Supervisor 重新铸造新的 Authority 与新的 `S`；旧帧一律不可重用。已经 PRODUCTION_ACTIVE 的进程不因为启动器随后退出而失去其已建立的生产身份；该进程退出后，身份不自动转移。

### 7.8 Deployment Credential、签名私钥与验证公钥

必须区分三种材料，不得互相替代：

| 材料 | 归属 | 可访问主体 | 用途 |
|---|---|---|---|
| Deployment Credential | Trusted Deployment Control Principal | 仅 Supervisor 注入到官方启动器。应用用户不可读 | 授权启动器使用签名私钥签发本次 Authority。它可以是解包密钥、HSM 句柄、或凭据目录中的授权令牌，不一定等于私钥字节本身 |
| Authority 签名私钥 | 同一主体 | 仅官方启动器进程（及安装阶段的部署主体）。文件权限例如 `0400`，所有者为 root 或启动器用户 | 对 AUTHORITY 与 COMMIT 签名 |
| 子进程验证公钥 | 同一主体 | 官方启动路径只读访问。安装在固定、只读、root 所有或镜像不可变路径，例如 `0444` / `0440` | 按 `key_id` 验签 |

**公钥安装与完整性。** 路径由部署安装，不得来自环境变量、argv 或调用方参数。完整性属于部署信任根，应通过只读挂载、镜像不可变或包校验保护。公钥被替换且替换者同时拥有部署权限，属于信任根失陷。

**签名算法与 key ID。** 本设计锁定第 6.12 节：RFC 9052 `COSE_Sign1` + Ed25519（RFC 8032 PureEdDSA，COSE `alg` = `-8`），对被签名 statement 的 RFC 8949 §4.2.1 CDE 字节签名。`key_id` 必须是对 32 字节 Ed25519 公钥做 SHA-256 得到的 32 字节 bstr，按字节全等核验，必须在同一部署内唯一。未知或已撤销的 `key_id` 必须拒绝。不得再使用未定义的“规范化编码”或“canonical JSON”。

**轮换。** 部署可以同时安装多个验证公钥以支持重叠窗口。新启动必须使用当前签名私钥。重叠结束后，旧公钥从信任集移除或标记撤销。

**撤销。** 官方启动路径必须在验签前检查 `key_id` 是否已撤销（撤销清单与公钥一同安装在只读路径，或直接移除该公钥）。已撤销或未知的 `key_id` 导致 AUTHORITY 与 COMMIT 一律失败。撤销不能“远程收回”一个已经完成线性化的 PRODUCTION_ACTIVE 进程；那属于运维停止该进程并轮换密钥。尚未进入线性化点的握手必须失败。

**旧 Authority 失效。** 每个 Authority 都有第 6.13 节定义的 `issued_at_boottime_ns` / `expires_at_boottime_ns` 与 `boot_id` 绑定，并绑定唯一的 `nonce` 与 `authority_id`。密钥撤销后，用旧 `key_id` 签发的未完成握手全部失效。新的启动实例必须使用新的 nonce、新的 `authority_id` 和新的 `S`。

**`nonce` 与 `authority_id` 的唯一性与生命周期。** `launcher_nonce` 与 `child_nonce` 都是密码学意义上的高熵一次性随机数，只存在于本次握手内存中，不得写入环境、argv、日志、审计或磁盘。`authority_id` 是本次签发的唯一标识，进入 `S` 与审计标签，生命周期与该 Authority 相同：直到线性化、`ABORTED` 或过期。二者都不得跨启动实例复用。审计可以记录 `authority_id`，不得记录 nonce 明文。

**签名成功不是存活证明。** 签名只证明持有对应私钥的主体在某个时刻签发了这些字节。当前启动器进程实例是否仍是 `S` 中那个仍然存活的实例，以及 COMMIT 是否可被接受，必须另外由发送时凭据与接收/验证窗口内仍然有效的 `pidfd` / `starttime` 证明。签名成功尤其不能替代第 5.4.1 节观察，更不能替代方案 B 提交权释放。

---

## 8. 启动实例绑定定义

启动实例标识 `S` 绑定的是“这一次”目标进程启动，而不是一个 PID，也不是“某个继承来的 FD”。Authority 必须绑定完整的 `S`，不得跨进程转交、重放或复用。封印必须覆盖两端独立的进程实例字段和两端独立的 socket inode。

### 8.1 `S` 的组成及每一项的含义

`S` 必须包含下列全部字段。缺少任一字段的实现都应在审查中被拒绝。字段名可以在实现中有别名，但语义不得缺失。第三轮中的 `launcher_end_inode` / `child_end_inode` 分别对应本轮的 `launcher_socket_inode` / `child_socket_inode`；第三轮只有子进程侧完整实例字段，本轮补齐启动器侧强制字段与 `authority_id`。

**`boot_id`。** 来自 `/proc/sys/kernel/random/boot_id`。它标识一次内核启动。`starttime` 只在同一次启动内可比较；跨 reboot 后旧的 `starttime` 与旧 PID 都可能在数值上再次出现。把 `boot_id` 纳入 `S`，是为了拒绝跨启动重放旧帧。它由内核通过 `/proc` 提供，不是调用方自声明的信任根，也不是发送者身份。

**`launcher_pid_hint`。** 启动器在创建 `socketpair` 之前的 `getpid()`。仅辅助提示，不是安全身份。

**`launcher_starttime`。** 启动器在创建 `socketpair` 之前从 `/proc/self/stat` 采集的启动时刻。这是强制字段，不是可选项。它与 `launcher_pid_hint`、启动器 `pidfd` 一起区分“同一个数字 PID 的前后两个启动器进程实例”。子进程验证 AUTHORITY 与 COMMIT 时必须核验该字段。

**`launcher_uid`、`launcher_gid`。** 启动器在创建 `socketpair` 之前的 **real** UID/GID。子进程必须要求 AUTHORITY 与 COMMIT 的 `SCM_CREDENTIALS` real UID/GID 与它们一致，并与部署安装的预期启动器身份一致。

**`child_pid_hint`。** 子进程创建后的 PID 数字。仅辅助提示，不是安全身份。

**`child_starttime`。** 启动器在子进程创建后从 `/proc/<child>/stat` 采集、并与子进程在 HELLO 中自报的 `/proc/self/stat` 值核验的启动时刻。强制字段。它不能代替 `SCM_CREDENTIALS` 或子进程 `pidfd`。

**`child_uid`、`child_gid`。** 降权后的子进程 **real** UID/GID。启动器必须要求 HELLO / ACK / ASSEMBLY_READY 的发送时 real UID/GID 与它们一致。

**`launcher_socket_inode` 与 `child_socket_inode`（两个不同的值）。** `socketpair()` 创建两个已经相连但彼此不同的 endpoint。对每个 FD 做 `fstat` 得到的 `st_dev` + `st_ino` 不应被假设为相同。启动器在创建时记录两个角色标注的 inode，并写入封印后的 AUTHORITY 帧。每一方只把自己的**本地** inode 与自己的角色对照：子进程的本地 inode 必须等于 `child_socket_inode`，而不是 `launcher_socket_inode`；启动器核验 HELLO 中的 `child_local_inode` 时，必须把它与创建时的子进程端 inode 比较。任何把两端当成同一 inode、或把对端 inode 当作本地 inode 的核验，都必须失败。

**`nonce`（即 `launcher_nonce`，记为 `N`）。** 启动器为每一次启动生成的密码学意义上的高熵唯一随机数。它进入封印后的 AUTHORITY 与 COMMIT，防止把一次启动的帧复用到另一次启动。`N` 不得写入环境、argv、日志、审计或磁盘。HELLO 中的 `child_nonce` 绑定到本次握手，但不替代 `N`。

**`authority_id`。** 本次 Authority 签发的唯一标识，进入封印、ACK、ASSEMBLY_READY、COMMIT、`COMMIT_VERIFIED_READY` 与审计标签。不得与环境变量中的字符串标签混同。

**`commit_auth_memfd_inode`。** 启动器在准备阶段创建的 Commit Authority `memfd` 的 `st_dev` + `st_ino`。它把方案 B 提交权对象绑定到本次启动实例，防止用另一个映射或转交的无关 memfd 冒充本次提交权。子进程验证 AUTHORITY、COMMIT 与 `COMMIT_VERIFIED_READY` 时必须核验该字段。

**预期官方入口与 Canonical Process Trust Module 的 URL / realpath。** 把 Authority 绑定到本次打算执行的官方启动入口，以及本安装路径下唯一的 `dist/process-trust.js` 解析身份。防止把给某次官方入口 / 某份 SDK 安装的帧用到另一入口或另一份 SDK 副本上。

### 8.2 生成 → 传递 → 核验 → 失效

**生成。** 启动器在取得 Deployment Credential 之后、创建 `socketpair` 之前记录启动器实例字段并打开自身 `pidfd`，生成 `N` 与 `authority_id`。创建通道并派生目标进程后，采集子进程实例字段与两个角色标注的 inode。HELLO 验证通过后，用已验证的 HELLO（含 `child_nonce`）补全 `S` 并封印。

**传递。** `S` 只出现在经进程外 `SOCK_SEQPACKET` 传递、并由签名私钥封印的 AUTHORITY 与 COMMIT 帧中。不得通过环境变量、argv、磁盘文件或可被普通模块读取的副作用通道传递。`SCM_CREDENTIALS` 不携带 `S`；它只鉴定发送方。启动器 `pidfd` 只通过 AUTHORITY 的 `SCM_RIGHTS` 传递。

**核验。** 启动器按 6.6 核验 HELLO / ACK / ASSEMBLY_READY 发送方与实例字段。子进程按 6.5 核验 AUTHORITY / COMMIT 发送方、启动器进程实例、封印、以及帧内 `S` 与本进程本地观察是否一致。任一方都不得用对端 inode 冒充本地 inode。PID 重用、FD 转交、同 UID 的其他进程发送、以及旧握手重放，都必须在发送者身份或进程实例（`pidfd` + 强制 starttime）上失败。

**失效 / 作废。** 下列任一事件使该 `S` 上的 Authority 立即无效：成功线性化并关闭、协议 FD 在未接受 COMMIT 的情况下关闭、时间有效性失败或 `boot_id` 变化、启动器在方案 B 线性化之前退出、目标进程在线性化前退出、装配准备失败进入 `ABORTED`、COMMIT 帧验证失败、第 5.4.1 节观察失败或提交权未能被干净释放。下一次启动必须生成新的 `N`、新的 `authority_id` 与新的 `S`（新的 socketpair inode、新的子进程 `starttime`、新的子进程 `pidfd`；若启动器进程也是新的，则新的 `launcher_starttime` 与启动器 `pidfd`）。旧帧对任何进程都不可重用，包括 PID 碰巧相同的新进程。已完成线性化的生产进程不把“启动器还活着”当作身份的持续条件。

### 8.3 拒绝行为的明确化

- **启动器或子进程 PID 重用。** 新进程即使获得相同 PID 数字，其 `starttime` 与 `pidfd` 也不指向原实例。HELLO / ACK / ASSEMBLY_READY / AUTHORITY / COMMIT 必须拒绝。
- **FD 转交给同 UID 进程。** 发送时 `SCM_CREDENTIALS.pid` 与持有的对端 `pidfd` 不一致，或 `starttime` 不一致，必须拒绝。同 UID 不能成为接受条件。
- **自建 socketpair。** 发送者不是官方启动器实例，且无法产生合法封印，必须拒绝。
- **旧握手重放。** nonce、`authority_id`、inode、starttime 或状态机阶段不匹配，必须拒绝。COMMIT 跨 nonce 或跨启动实例重放必须拒绝。

---

## 9. 抢先消费防护

### 9.1 上一轮缺口

更早一稿曾允许官方 preload 在普通模块之前“安装未消费的 Authority”，然后由公开 `bootstrapProductionTrustedRuntime()` 消费并装配。这把消费能力留给了任何随后运行的公开 API 调用方，普通模块可以抢先消费。该缺口必须用结构解决，而不是用调用约定解决。第二轮已锁定结构性方案；本轮不重新开放。第三轮仍把消费与装配放在 ACK 之后、通道关闭之后直接走向生产身份；本轮把生产激活从该序列中分离，公开 API 仍然不得参与其中任何一步。

### 9.2 锁定的结构方案

1. 受控启动路径必须在普通应用模块执行之前，完成 Authority 的验证、消费、Runtime Assembly 准备，并仅在合法 COMMIT 被接受后完成生产激活。进程入口是官方启动路径，不是应用 `main`。
2. 普通 SDK 模块不得获得首次装配所需的消费能力。消费函数不得从 `dist/index.js` 的公开表面到达，也不得由 `runCogniWeaveCli()` 间接触达一条可绕过官方启动顺序的路径。
3. 从公开 Root 撤回首次装配。`bootstrapProductionTrustedRuntime()` 的锁定决策是：保留函数名以维持可审查的导出表面，但其语义必须改为 **attach-or-refuse**。若官方 Runtime 已经完成装配并已进入 PRODUCTION_ACTIVE，则返回/附着到该 Runtime；否则拒绝。它不得建立生产身份，不得消费 Authority，不得提升已有非生产或未建立状态。调用方传入的任何参数仍然拒绝。它也不得发起或完成第 6 节的握手，不得发送或等待 COMMIT。
4. `runCogniWeaveCli()` 不得铸造 Authority，不得绕过官方启动顺序去消费，不得独立建立 Production Runtime。生产 `serve` 只能在官方启动路径已经完成线性化之后继续监听或报告已装配结果；作为库被普通应用调用且尚未 PRODUCTION_ACTIVE 时，必须拒绝生产建立。
5. 线性化或失败后关闭所有可重复消费的通道，见 7.7。

这样，普通模块开始执行时，要么生产 Runtime 已经激活且通道已关闭，要么不存在可消费的 Authority。两种情况下，公开 API 都不能完成首次装配。

还须明确：`SCM_CREDENTIALS` 鉴定的是进程实例，不是进程内“哪一段代码”在发送。因此，若恶意 preload 已在同一子进程内、在官方启动路径之前运行，它将具有与目标子进程相同的发送时凭据。该威胁不靠对等凭据关闭，而靠 ADR-BA-08 的 exec 边界清理，以及“首次装配不留给普通模块”的结构。Supervisor 自己把恶意入口写进信任根，属于部署控制面残差。

### 9.3 为什么不采用“隐藏内部入口但仍由公开 bootstrap 消费”

隐藏函数只改变可达性，不产生不可伪造的启动授权。当前 `runCogniWeaveCli()` 已是公开 Root 导出；若内部消费仍能被该导出触发，缺口只是平移。本设计因此把首次消费、装配准备与最终提交从全部公开 API 中移除。

---

## 10. Canonical Process Trust Module

### 10.1 模块身份

Canonical Process Trust Module 是进程内唯一允许持有下列状态的模块：冻结的 Process Environment Claim、生产身份快照、Authority 消费标记、装配准备/失败闭状态、最终提交状态（含 `ASSEMBLY_READY_SENT`、`COMMIT_VERIFIED`、`PRODUCTION_ACTIVE`、`ABORTED`），以及用于检测第二实例的进程级 canary 登记。

它在构建产物中的唯一物理位置是发布包内的：

```
dist/process-trust.js
```

`dist/index.js` 与 `dist/cli.js`（以及 `dist/official-start.js`）都必须以稳定相对说明符导入该文件：

```js
import { /* 非铸造、非首次装配的进程信任查询 */ } from "./process-trust.js";
```

不得把该模块的源码内联进任一 bundle。ESM 实例身份是解析后的绝对模块 URL。只要两个 bundle 从同一安装路径解析到同一物理文件，它们共享同一模块实例与同一份私有状态。

### 10.2 重复实例的检测与拒绝

可能产生第二实例的原因包括：不同绝对 URL、路径别名、symlink 解析到不同路径、重复安装（例如应用依赖与某包嵌套依赖各有一份 `@cogniweave/sdk`）、动态 import 指向另一副本、或未来 CJS 包装生成另一模块对象。

锁定策略：

- 模块初始化时可使用 `Symbol.for(...)` 作为**进程级 canary**，且仅用于检测第二份初始化。
- 若 canary 已存在，第二实例必须 fail-closed：不得建立生产身份，不得铸造或消费 Authority，不得“借用”第一份实例的封印内部状态，不得发送或接受 COMMIT。
- 攻击者预先设置 canary，只能造成官方启动也被拒绝（拒绝服务），不能伪造生产身份。Canary 不授予信任。
- 两份已安装的 SDK 就是两个模块实例。第二份必须 fail-closed，并且不得共享第一份的 sealed internals。把针对第一份模块 URL 封印的 Authority 拿到第二份副本上消费，也必须因 `S` 中的模块 URL / realpath 不匹配而失败。

### 10.3 当前代码不兼容

`scripts/build-sdk.mjs` 对 `src/index.ts` 与 `src/cli.ts` 分别调用 `esbuild.build({ bundle: true })`，没有把 `process-trust` 标为 `external`。因此 `dist/index.js` 与 `dist/cli.js` 各自内联一份 `src/auth/process-trust.ts` 的模块私有状态。同一进程同时加载 Root 与 CLI 时，会出现两份互不知情的快照、两份生产槽位、两套一次性 permit。这不是假设，而是实现代码 tip `42a387a` 已存在的发布布局。本设计把该事实记录为获批后必须修复的不兼容项。`assertSafePublishedLayout()` 当前还禁止 `PUBLISHED_DIST_FILES` 之外的任何 `dist/` 文件，获批后的实现必须把 `process-trust.js` 与 `official-start.js` 纳入发布白名单，同时继续禁止把 `journal/repair`、`canonical-resolver-registry` 等内部模块发成独立可执行文件。

---

## 11. 双 Bundle 构建与发布结构

### 11.1 锁定的构建策略

选择：**外部化一个 Canonical Process Trust Module 为独立已发布文件，并使两个 bundle 导入同一物理文件。**

不选择“单一 Runtime Bundle 取代全部入口”作为本轮主策略，因为公开 Root 与 CLI 仍需要独立入口；但两者必须共享外部化的信任模块。不选择“仅靠进程级 Symbol 共享可变状态”作为信任状态本身，因为 Symbol 可被预置，只能做检测。

esbuild 必须保证：

- 先单独构建 `dist/process-trust.js`（可由 `src/auth/process-trust.ts` 或其获批后的等价入口生成，自身不再依赖会形成环的 bundle）。
- 构建 `dist/index.js`、`dist/cli.js`、`dist/official-start.js` 时，将 Canonical Process Trust Module 标为 `external`，并配合稳定相对说明符插件或 `alias`，使输出文件中出现的导入就是 `./process-trust.js`，而不是被内联的 IIFE，也不是指向 `src/auth/process-trust.ts` 的源码路径。
- 构建门禁必须断言：`dist/index.js` 与 `dist/cli.js` 的源码包含 `from "./process-trust.js"`（或等价的同一相对说明符），且不包含 `applyOfficialProductionTrustEstablishment` 的内联副本，也不再各自声明一份 `frozenEnvironmentClaim`。
- typings 门禁继续禁止把内部信任操作、permit、测试钩子写入 `dist/index.d.ts`。`process-trust.js` 与 `official-start.js` 不得成为普通应用用来铸造或首次装配的 `package.exports` 公开 API。它们必须出现在发布 tarball 的 `files` 中，否则运行时无法解析相对导入。

### 11.2 发布 tarball 布局（目标）

```
@cogniweave/sdk-<version>.tgz
├── bin/cogniweave.mjs          # 薄官方包装：不得铸造，不得绕过官方启动顺序
├── dist/process-trust.js       # 唯一物理 Canonical Process Trust Module
├── dist/official-start.js      # 官方启动入口；不是供普通应用铸造或首次装配的 package export
├── dist/index.js               # 公开 Root；import ./process-trust.js；不得内联之
├── dist/index.d.ts
├── dist/cli.js                 # CLI bundle；import ./process-trust.js；不得内联之
├── dist/models.js
├── dist/models.d.ts
├── dist/contracts.js
├── dist/contracts.d.ts
├── datasets/ ...
├── scripts/ ...                # 现有发布内容；不得把内部 Authority 铸造工具作为公开 API
├── docs/ ...
└── package.json                # exports 仍不提供 require 条件；不把 official-start / process-trust 做成普通应用的铸造入口
```

`bin/cogniweave.mjs` 必须改为进入官方启动顺序（加载 `dist/official-start.js`），而不是像当前实现那样直接 `import("../dist/cli.js")` 后调用 `runCogniWeaveCli()`。若无 Supervisor 交付的 Authority、成功的双向握手与被接受的 COMMIT，生产建立必须拒绝；非生产、非 mixed 的只读或开发命令可按既有规则继续，但不得借此提升生产身份。

`dist/official-start.js` 即使因物理路径可被 `node dist/official-start.js` 执行，没有真实 Supervisor 通道与第 6 节握手及最终提交也必须 fail-closed。不得把它注册为“普通应用用来首次装配的官方后门”。

### 11.3 模块依赖与构建结构

```mermaid
flowchart TB
  subgraph deploy [部署控制面]
    principal[Trusted Deployment Control Principal]
    supervisor[Service Manager / Deployment Supervisor]
    cred[Deployment Credential 与签名私钥]
    launcher[官方启动器二进制]
    principal --> supervisor
    principal --> cred
    principal --> launcher
    supervisor -->|ExecStart / ENTRYPOINT| launcher
    supervisor -->|LoadCredential 或等价 fd| launcher
  end

  subgraph proc [降权后的 Node 生产进程]
    bin["bin/cogniweave.mjs 薄包装"]
    official["dist/official-start.js"]
    trust["dist/process-trust.js\n唯一 Canonical Process Trust Module"]
    index["dist/index.js"]
    cli["dist/cli.js"]
    app[普通应用模块]
    bin --> official
    official --> trust
    official -->|验证、消费、准备、接受 COMMIT 后| cli
    index --> trust
    cli --> trust
    app -->|公开 API 仅 attach-or-refuse / 拒绝| index
  end

  launcher -->|SOCK_SEQPACKET + SCM_CREDENTIALS\n两端 pidfd 与双 inode 绑定\nHELLO-AUTHORITY-ACK-READY-COMMIT| official
```

构建工具保证：

```mermaid
flowchart LR
  srcTrust["src/auth/process-trust.ts"] --> outTrust["dist/process-trust.js"]
  srcIndex["src/index.ts"] --> esbIndex["esbuild bundle\nexternal: process-trust"]
  srcCli["src/cli.ts"] --> esbCli["esbuild bundle\nexternal: process-trust"]
  srcOfficial["官方启动源"] --> esbOfficial["esbuild bundle\nexternal: process-trust"]
  esbIndex --> outIndex["dist/index.js\nimport ./process-trust.js"]
  esbCli --> outCli["dist/cli.js\nimport ./process-trust.js"]
  esbOfficial --> outOfficial["dist/official-start.js\nimport ./process-trust.js"]
  outTrust --- outIndex
  outTrust --- outCli
  outTrust --- outOfficial
```

---

## 12. CLI / OpenBot 集成协议

### 12.1 入口权限表

| 入口 | 是否能签发 Authority / COMMIT | 是否能消费 Authority | 是否能建立 Production Runtime |
|---|---|---|---|
| 受控 Deployment Supervisor | 按设计定义：通过官方启动器铸造，或把 Deployment Credential 交给官方启动器。Supervisor 本身若不兼为官方启动器，则不直接消费、不直接装配、不直接发送 COMMIT | 否，除非它同时就是官方启动器 | 否，除非它同时就是官方启动器 |
| 官方启动器 | 是，且仅在取得 Deployment Credential 后。负责签发 AUTHORITY 与 COMMIT，验证 HELLO / ACK / ASSEMBLY_READY 的发送方与实例 | 否。铸造并交付，不在应用模块空间里消费 | 否。装配准备与激活发生在降权后的官方启动路径，且激活取决于 COMMIT 被接受 |
| 官方 `bin/cogniweave.mjs` | 不得自行成为信任根，不得签发 | 仅按受控协议把控制权交给官方启动路径 | 仅在官方启动顺序内，且仅当已有真实 Supervisor 交付的 Authority、完成第 6 节握手并接受 COMMIT |
| `dist/official-start.js` | 不得签发 | 仅按受控协议，作为官方启动顺序的唯一首次消费点 | 仅在官方启动顺序内，且仅在线性化点之后 |
| `runCogniWeaveCli()` | 不得 | 不得绕过启动器去消费 | 不得独立建立 |
| 普通 SDK Root Import | 不得 | 不得 | 不得。公开 `bootstrapProductionTrustedRuntime()` 仅为 attach-or-refuse |
| 普通应用模块 | 不得 | 不得 | 不得 |
| OpenBot 集成宿主 | 必须遵循同一协议，不得自建例外 | 仅按协议限定 | 不得自建例外 |
| Worker / Child Process | 不得自行取得 | 不得继承主实例 Authority | 不得独立建立 |

若某一入口需要不同权限，本设计不给予例外。任何未来变更必须单独提供可证明的安全依据并重新评审。

### 12.2 OpenBot 未来集成

OpenBot 必须二者择一：

1. 实现同一受控启动协议（由 OpenBot 侧的 Supervisor / 宿主包装器取得 Deployment Credential，铸造并交付进程绑定 Authority，再进入官方启动顺序并完成最终提交）；或
2. `exec` 官方受控启动器，由官方启动器完成铸造与官方启动顺序。

不得为 OpenBot 提供环境变量特权，不得接受调用方自声明 Principal / Provider / Delegation Store，不得提供“嵌入式已是生产”的声明式例外。本轮只定义该约束，不修改 OpenBot 仓库，不实现宿主适配。本轮不重开 ADR-BA-05。

### 12.3 官方 CLI 目标路径与当前缺口

当前缺口：`bin/cogniweave.mjs` 直接调用公开 `runCogniWeaveCli()`，生产 `serve` 再调用公开 bootstrap，与普通库调用没有授权差异。

目标路径：

1. Supervisor 启动官方启动器并注入 Deployment Credential 与签名材料。
2. 启动器记录自身实例，创建 `SOCK_SEQPACKET` 通道，记录双 inode，以 `clone3(CLONE_PIDFD)` 派生并获得子进程 `pidfd`，降权 exec 官方启动入口。
3. 官方启动路径与启动器完成第 6 节双向握手与最终提交，然后才关闭通道。
4. 然后才进入官方 `serve` listen，或再加载应用模块。
5. 若部署方改为在自己的 `node app.js` 里设置环境变量并调用公开 bootstrap 或公开 `runCogniWeaveCli(["serve"])`，因没有启动器交付的 Authority、成功握手与被接受的 COMMIT，必须拒绝。

---

## 13. ESM、CJS、Worker、Child Process 支持边界

当前官方包是 `"type": "module"`，`exports` 没有 `require` 条件。本设计把**生产身份建立**的支持范围锁定为 **ESM-only**。未设计的能力必须显式拒绝，不得隐式支持。本轮不重开 ADR-BA-06。

| 加载或执行形态 | 生产身份建立 | 行为 |
|---|---|---|
| 同一 SDK 同时从 Root 与 CLI 导入（同一安装、同一 `dist/process-trust.js` URL） | 允许共享同一份已激活状态 | 两者看到同一 Canonical Process Trust Module。首次装配与激活仍只能由官方启动路径完成 |
| 不同路径导入同一物理文件（realpath 相同） | 共享同一 ESM 实例 | 合法共享；不是第二信任根 |
| symlink / 路径别名解析到不同 URL | 视为可能的第二实例 | canary 检测后第二实例 fail-closed |
| 重复安装两份 CogniWeave | 禁止共享第一份封印内部 | 第二实例 fail-closed，不得建立生产身份；针对另一模块 URL 封印的 Authority 也不得在此消费 |
| 同一进程动态导入多个 SDK 副本 | 同上 | 同上 |
| ESM cache 与重复模块 URL | URL 不同即不同实例 | 第二实例 fail-closed |
| 未来 CommonJS `require` 或 CJS 包装 | 明确不支持生产身份 | 必须显式拒绝生产身份建立；不得 silently 走 ESM 快照 |
| Worker Threads | 不得独立建立，不得继承主实例 Authority | 官方生产 Authority 只允许主启动实例消费。Worker 内的生产请求 fail-closed |
| Child Processes | 不得继承已消费 Authority，不得自行铸造 | FD 关闭且 `FD_CLOEXEC`；即使误继承，孙进程的 `SCM_CREDENTIALS` 与 `starttime` 也不等于原子获得的原 `pidfd` 实例，且 `S` 不匹配。子进程若要成为生产实例，必须由 Supervisor 重新铸造并走官方启动顺序。本设计默认不把孙进程自动升级为生产实例 |

测试钩子 `runWithSimulatedProductionProcess()` / `installSimulatedProcessTrustForTests()` 必须继续保持非公开，且 typings 门禁拒绝写入 `dist/index.d.ts`。它们永远不是真实 Bootstrap Authority，也永远不能代替 COMMIT。

---

## 14. 攻击场景矩阵

每项均给出 Threat ID、攻击前提、攻击路径、预期安全结果、具体防护、以及未来测试证明方式（只设计，不实现、不运行）。T-01 至 T-20 的覆盖范围保持不变。本轮重写了仍带有“ACK 即为终点”、错误 `SO_PEERCRED` 用法或 `SOCK_STREAM` 完整帧假设的 T-04、T-11、T-14，并同步修正 T-12、T-15、T-16、T-20 中与最终提交和启动器实例有关的表述。

### T-01 普通应用在 SDK import 前修改环境变量

- 攻击前提：攻击者控制应用入口，能在 import `@cogniweave/sdk` 前写入 `COGNIWEAVE_RUNTIME_MODE=production`、任意 `COGNIWEAVE_BOOTSTRAP_AUTHORITY_ID`、`COGNIWEAVE_ENGINE_ENVIRONMENT=service` 等。
- 攻击路径：改 env → import 公开 Root → 调用公开 bootstrap 或其它公开 API。
- 预期安全结果：冻结声明最多成为生产请求或激活生产边界；不得仅凭环境声明建立正式生产身份或 Production Runtime。
- 具体防护：env 只是 Process Environment Claim；首次装配只在官方启动路径且必须有真实 Authority、成功的双向握手与被接受的 COMMIT。
- 测试证明：fresh child process 先写 env 再 import 并调用公开 API，断言无 Production Identity、无 Runtime 对生产开放、无 Store 副作用。

### T-02 普通应用先 import SDK Root，再动态导入 CLI

- 攻击前提：同一进程、同一或不同 bundle 顺序由应用控制。
- 攻击路径：`import "@cogniweave/sdk"` 后再 `import(cliBundle)`，试图利用两份状态或第二次初始化建立生产身份。
- 预期安全结果：若为同一 `dist/process-trust.js`，状态唯一且仍无 Supervisor Authority 与 COMMIT 则不能首次装配；若形成第二实例，则第二实例 fail-closed。
- 具体防护：外部化唯一信任模块；canary 拒绝第二实例；公开 API 无首次装配能力。
- 测试证明：同进程按该顺序加载两个入口，检查只有一份信任状态，且公开路径不能装配或激活。

### T-03 普通应用先导入 CLI，再导入 SDK Root

- 攻击前提：与 T-02 相同，顺序相反。
- 攻击路径：先加载 `dist/cli.js` 或公开 `runCogniWeaveCli`，再加载 Root。
- 预期安全结果：与 T-02 相同，顺序不能产生额外授权。
- 具体防护：同 T-02。
- 测试证明：逆序重复 T-02 断言。

### T-04 普通应用自行创建 pipe/socketpair 并启动官方 CLI

- 攻击前提：攻击者能 `socketpair()` 或 `pipe()` 并 spawn `bin/cogniweave.mjs` / `dist/official-start.js`，把自建 FD 继承到固定协议编号，甚至在该 FD 上写入自造 HELLO、AUTHORITY、ACK、ASSEMBLY_READY 或 COMMIT。
- 攻击路径：自建通道伪装成 Supervisor 交付。可能的变体包括：应用作为父进程与官方入口握手；应用在自建 socket 两端同时扮演“启动器”和“子进程观察者”；应用把自建 FD 放到 FD 3 后直接 exec 官方入口；自建 `SOCK_STREAM` 或 `SOCK_SEQPACKET`。
- 预期安全结果：拒绝生产建立。退出状态非零（或官方约定的失败闭退出码）。无 Production Identity，Runtime 不对生产开放，无持久化副作用。
- 具体防护：
  - 普通 pipe 不能携带 `SCM_CREDENTIALS`，官方路径因缺少发送时凭据而拒绝。
  - 自建 `socketpair` 的 `SO_PEERCRED` 只反映该应用为创建者，子进程的次要检查在权限分离下失败。
  - 应用在自建通道上发送的任何 AUTHORITY 或 COMMIT，其发送时 `SCM_CREDENTIALS` 是该应用，不是官方启动器进程实例；也无法产生可通过官方验证公钥校验的签名；更不能提供与封印一致的启动器 `pidfd` / `launcher_starttime`。
  - 真实启动器只在自己创建、并已用子进程 `pidfd` 登记的那一对 socket 上交谈，不会对应用自建的对进行 HELLO 验证后签发。
  - 不得把“对端 UID 看起来像某个进程”、“`SCM_CREDENTIALS.pid == SO_PEERCRED.pid`”或“存在继承 FD”当作授权。
- 测试证明：测试进程以应用用户自建 pipe 与 socketpair，分别把 FD 继承给官方 bin / official-start，写入自造帧或尝试自行完成握手直至 COMMIT；断言子进程 fail-closed。见第 16 节 XT-01、XT-02、XT-03 与 DT-14。

### T-05 普通应用直接执行 `bin/cogniweave.mjs`

- 攻击前提：攻击者可执行官方 bin 或 `npx cogniweave serve`，并可设置生产环境变量。
- 攻击路径：直接 exec 官方包装，期望“官方入口”自我授权。
- 预期安全结果：无 Supervisor 交付的 Authority、成功握手与被接受的 COMMIT 时拒绝生产建立。执行官方 bin 本身不是授权。
- 具体防护：bin 是薄包装，不得铸造；官方启动路径缺通道或握手失败即失败。
- 测试证明：无启动器协议直接执行 bin 的生产 `serve`，断言非零退出、无激活、无生产 Store 副作用。

### T-06 普通应用抢先调用公开 Bootstrap API

- 攻击前提：即便存在官方启动，若消费能力暴露给公开函数，应用可能插在装配前或 COMMIT 前调用。
- 攻击路径：在应用模块中调用 `bootstrapProductionTrustedRuntime()`，试图消费尚未关闭的 Authority、自行首次装配、发起握手，或在 PREPARED 阶段把 Runtime 提升为生产可用。
- 预期安全结果：公开函数不能首次装配，不能完成握手，不能接受或代替 COMMIT；若官方激活尚未完成，拒绝；若已完成，仅能 attach。无法抢先消费。
- 具体防护：普通模块执行前已完成消费、准备、最终提交并关闭通道；公开函数无消费能力，也无握手能力。
- 测试证明：构造“通道已交付但故意延迟官方装配或延迟 COMMIT”的对照必须在实现中被消除；对抗测试应证明应用代码运行时要么通道已关闭且 Runtime 已 PRODUCTION_ACTIVE，要么公开调用拒绝。另测纯公开调用（无通道）拒绝。

### T-07 普通应用重复调用 Bootstrap API

- 攻击前提：公开函数仍可被多次调用。
- 攻击路径：第一次 attach 或拒绝后再次调用，试图提升或重建装配。
- 预期安全结果：已激活则重复 attach 不得替换 Runtime、不得产生第二个 Assembly；未激活则每次都拒绝。不得提升身份。
- 具体防护：attach-or-refuse；装配封存不可替换；消费与提交标记已关闭。
- 测试证明：多次调用公开函数，断言 Assembly 身份不变或持续拒绝。

### T-08 多个模块并发请求 Runtime 装配

- 攻击前提：多个 import 或并发任务同时请求装配。
- 攻击路径：并发调用公开 API 或内部路径，竞态双装配或双激活。
- 预期安全结果：最多一次成功的官方激活；并发失败者不能得到第二份生产身份，也不能看到半装配或半提交状态。
- 具体防护：仅官方启动路径可装配与激活，且在 Canonical Process Trust Module 的临界区内按状态机串行化。
- 测试证明：并发触发（包括同进程多模块），断言单一 Assembly，失败路径 fail-closed。

### T-09 同一进程加载两份 SDK

- 攻击前提：两份不同安装路径的 `@cogniweave/sdk`。
- 攻击路径：第二份副本试图独立建立生产身份，或读取第一份内部状态，或消费为第一份模块 URL 封印的 Authority。
- 预期安全结果：第二实例 fail-closed，不得共享第一份 sealed internals，不得独立建立生产身份。
- 具体防护：`Symbol.for` canary 仅用于检测并拒绝；外部化模块不能跨不同 URL 自动合并私有状态；`S` 绑定 Canonical Process Trust Module 的解析 URL / realpath。
- 测试证明：从两个目录安装并在同一进程导入，断言第二份拒绝生产建立且无法读取第一份私有快照。

### T-10 两个 Bundle 分别创建独立信任状态

- 攻击前提：当前实现代码 tip 的内联双 bundle 布局。
- 攻击路径：Root 与 CLI 各自拥有 `frozenEnvironmentClaim` 与 snapshot，一份失败另一份成功，或重复消费。
- 预期安全结果：获批后的发布布局下不可能各自创建独立可成功的生产信任状态。
- 具体防护：外部化 `dist/process-trust.js` 与构建门禁。
- 测试证明：packed tarball 中断言两 bundle 均 import `./process-trust.js` 且不内联冻结快照；同进程加载后 `getProcessTrustSnapshot()` 观察为同一状态。

### T-11 Authority 被重复交付或重放，以及跨进程转交；COMMIT 被重放

- 攻击前提：攻击者获得一次合法 AUTHORITY 或 COMMIT 帧的副本，或让启动器/通道重发，或把协议 FD / 已接收的帧转交给另一进程。
- 攻击路径：
  1. 在同一进程第二次提交同一合法 AUTHORITY 或 COMMIT。
  2. 在另一进程重放该帧字节（包括通过新的 socket 重新发送）。
  3. 将仍打开的子进程端 FD 传给另一进程，让其先读走已发送的 AUTHORITY 或 COMMIT，或在该 FD 上发送 HELLO / ACK / ASSEMBLY_READY。
  4. 在原目标子进程退出、PID 被新进程复用后，向新进程重放旧帧。
  5. 把一次握手的 COMMIT 用到另一个 nonce 或另一个启动实例。
- 预期安全结果：全部失败。不产生第二个 Assembly，不在任何非绑定进程中建立 Production Identity，无未经授权的持久化副作用。
- 具体防护：
  - 一次性消费标记、状态机与通道关闭，拒绝同一进程再次消费或再次接受 COMMIT。
  - 另一进程重新发送旧帧字节时，新一次 `SCM_CREDENTIALS` 是那一进程，不是原启动器实例；子进程必须拒绝。
  - 另一进程持有复制或转交的 FD 并发送 HELLO / ACK / ASSEMBLY_READY 时，启动器按发送时凭据 + 子进程 `pidfd` 拒绝，且不发送 AUTHORITY 或 COMMIT。
  - 若 AUTHORITY 或 COMMIT 已进入子进程端接收缓冲、被另一进程抢先读走：该进程的 `starttime`、PID 实例与 `S` 不一致，官方路径不得消费或激活；原目标进程则因读不到完整帧或通道异常而 fail-closed。不得出现“两个进程都建立生产身份”，也不得出现“错误进程建立、合法进程再降级成功”。
  - PID 重用时 `starttime` / `boot_id` / 新的 socket inode / 新的 nonce / 新的 `authority_id` 均与旧 `S` 不符；原子获得的原 `pidfd` 不会转向新进程。
  - COMMIT 的签名、nonce、`authority_id` 与状态机共同拒绝跨握手重放。
- 测试证明：见第 16 节 XT-02、XT-04、XT-05、XT-08 与 DT-07、DT-08、DT-09。重放同一帧到原进程与新进程，均拒绝。

### T-12 Authority 意外继承给孙进程

- 攻击前提：官方进程在关闭 FD 前 spawn 子进程，或未设 `FD_CLOEXEC`。
- 攻击路径：孙进程试图用继承来的 FD 建立生产身份，或在该 FD 上发送 HELLO / 读取残留 AUTHORITY 或 COMMIT。
- 预期安全结果：孙进程不得继承可用 Authority，不得建立生产身份。
- 具体防护：终态后立即关闭；`FD_CLOEXEC`；子进程缺新的 Supervisor 铸造则拒绝。即使误继承，孙进程发送时的 `SCM_CREDENTIALS` 与 `starttime` 也不等于启动器持有的原子 `pidfd` 中的原实例，帧内 `S` 亦不匹配。
- 测试证明：在官方路径中途或完成后 spawn grandchild，断言无可用 FD 且不能建立生产身份。

### T-13 Worker Thread 尝试建立独立生产身份

- 攻击前提：应用或宿主创建 `Worker`，并在 worker 内设置生产 env 或尝试传递 FD / 调用公开 bootstrap。
- 攻击路径：worker 独立装配或试图等待 COMMIT。
- 预期安全结果：拒绝。Worker 不得继承主实例 Authority，不得独立建立。
- 具体防护：生产建立仅限主启动实例；worker 入口显式拒绝。
- 测试证明：在 worker 中调用公开生产路径，断言失败且主实例状态不被破坏。

### T-14 Launcher 崩溃、退出、错误对端及伪造凭据，以及最终提交窗口内的退出

- 攻击前提：启动器在 HELLO 前退出、在 AUTHORITY 交付后退出、在 ACK 后退出、在 ASSEMBLY_READY 前退出、在 ASSEMBLY_READY 后且 COMMIT 前退出、在 COMMIT 已发送但子进程尚未接收时退出、在子进程已接收但帧验证尚未完成时退出、在 `COMMIT_VERIFIED` 之后但提交权尚未释放时退出、在线性化之后退出；或子进程在 COMMIT 接收前、帧验证期间或等待解锁期间退出；或对端不是本次子进程 / 不是原始启动器实例；或攻击者试图伪造创建时 / 发送时凭据，或把 `SCM_CREDENTIALS.pid == SO_PEERCRED.pid` 当成启动器实例证明，或试图用缓存身份、`waitid`、signal 0 或最后一次成功 `poll` 接受启动器已死后的排队 COMMIT。
- 攻击路径：
  1. 子进程在握手各阶段遇到 EOF 或超时。
  2. 子进程读到已交付但尚未提交的 AUTHORITY，或已发送 ASSEMBLY_READY 但收不到 COMMIT。
  3. 错误进程在复制或转交的 FD 上发送 HELLO 或 ASSEMBLY_READY。
  4. 攻击者构造与 `SO_PEERCRED`（创建者）不一致的发送者，或发送时 PID 与创建时 PID 数值相等但 `starttime` / `pidfd` 不同的启动器冒充，或试图在用户态填写虚假 `SCM_CREDENTIALS`。
  5. 启动器二进制被替换后启动。
  6. 篡改 COMMIT，或跨 nonce / 跨启动实例重放 COMMIT。
- 预期安全结果：在方案 B 线性化点之前一律 fail-closed，包括启动器在 COMMIT 已发送、甚至已进入内核队列之后、但提交权尚未被干净释放之前退出的情形，以及最后一次成功 `poll` 之后、解锁之前退出的核心竞态。无 Production Identity，Runtime 不对生产开放，无必须推迟的持久化副作用。只有提交权已按方案 B 被合法释放并完成线性化之后，启动器再退出才不撤销生产激活，见第 6.7.3、6.9、6.9.1 节。替换且同时拥有启动权属于信任根失陷，见 4.4。用户态无法伪造成其他 UID 的 `SCM_CREDENTIALS`。内核级伪造超出本模型。不得把 EOF、一次存活检查、缓存身份、`waitid`、signal 0 或“启动器曾经发送过 COMMIT”写成继续激活的授权。
- 具体防护：第 6 节的发送方与两端进程实例验证、短时窗、`SOCK_SEQPACKET` 完整性、封印校验、最终提交门禁；不可变镜像与文件完整性为部署控制。
- 测试证明：见第 16 节 XT-01、XT-02、XT-03、XT-07 与 DT-04 至 DT-11、DT-25、DT-26。必须分别模拟启动器与子进程在各握手阶段退出，以及 COMMIT 篡改和重放。

### T-15 Authority 验证完成后 Runtime 装配准备失败，或准备成功但最终提交失败

- 攻击前提：合法 Authority 已验证甚至已消费，但 Principal Provider、Delegation Store、Canonical Store 或 assembly guard 在准备阶段失败；或准备成功后 COMMIT 缺失、被拒绝或被篡改。
- 攻击路径：期望在 PREPARED 或提交失败后降级为 non-production，再注入调用方 Provider / Store，或把已构造 Runtime 直接对生产开放。
- 预期安全结果：fail-closed。不建立可用 Production Runtime，不降级，不接受调用方注入，不继续生产 Store 操作。已准备对象必须销毁。
- 具体防护：官方准备失败或 COMMIT 失败都走失败闭路径；公开 API 仍无首次装配能力；R5-B-R2 与既有生产边界保持；第 6.10 节副作用门禁。
- 测试证明：在官方路径注入准备失败或扣留/篡改 COMMIT，断言进程保持失败闭、公开 `createTrustedRuntime()` 等继续拒绝、无降级副作用。见 DT-02、DT-03、DT-07。

### T-16 `NODE_OPTIONS`、`--import`、`--require` 或 Loader 注入恶意 preload

- 攻击前提：攻击者能影响将被启动进程看到的环境或 argv（应用用户权限或被污染的 env 文件），试图在官方启动路径之前执行代码并窃取 FD。
- 攻击路径：`NODE_OPTIONS=--import=./evil.mjs` 或等价 `--loader` / `--require`。该 preload 若在同一子进程内运行，其 `SCM_CREDENTIALS` 与目标子进程相同，理论上也可抢先发送 HELLO 或 ASSEMBLY_READY。
- 预期安全结果：官方启动器在 `exec` 降权 Node 进程时必须清理并可预期地拒绝未允许的 preload。恶意 preload 不得消费 Authority，不得建立生产身份。若 Supervisor 自己显式 allowlist 了该 preload，则视为部署控制面扩大了信任根，必须被文档化为残差风险。
- 具体防护：启动器固定 exec argv，剥离 `NODE_OPTIONS`、`NODE_PATH` 以及 `--import` / `--require` / `--loader` / `--experimental-loader`，除非部署契约显式允许并单独评审；官方启动路径尽早占用通道。对等凭据不能单独关闭“同进程抢先执行”。
- 测试证明：在被启动环境中设置上述变量/参数后经官方启动器启动，断言它们不出现在子进程 exec 中，或官方路径 fail-closed；对比绕过启动器直接 `node --import ...` 运行官方文件时不得建立生产身份。

### T-17 生产配置混合或无效时执行 Store Factory、Migration、SQL Client、CLI 操作

- 攻击前提：同时存在生产标记与测试夹具，或其它 mixed/invalid 配置，随后调用 Store Factory、构造函数、SQL Client、Migration 或会产生副作用的 CLI 命令。
- 攻击路径：试图在 mixed 状态下继续生产数据面操作，或把 mixed 降级为普通 non-production。
- 预期安全结果：在所有上述副作用之前拒绝。Mixed/invalid 是独立拒绝态，与“缺少 Authority”或“缺少 COMMIT”不同，也不得落入普通 non-production。
- 具体防护：保持 R5-B-R2 已审查边界；本设计不得削弱该检查。即使未来握手成功，mixed/invalid 仍必须在副作用之前拒绝。
- 测试证明：沿用并扩展 R5-B-R2 非回归，覆盖 factory、constructor、SQL client、migration、CLI。

### T-18 通过 `runCogniWeaveCli()` 绕过官方启动入口

- 攻击前提：`runCogniWeaveCli` 仍是公开 Root 导出，可从普通应用以库方式调用 `runCogniWeaveCli(["serve"])`。
- 攻击路径：绕过 `bin/cogniweave.mjs` 与官方启动顺序，直接请求生产 serve。
- 预期安全结果：不得签发、不得绕过启动器消费、不得独立建立 Production Runtime，不得自行完成最终提交。
- 具体防护：该函数不再调用可首次装配的路径，也不得发起第 6 节握手；缺已 PRODUCTION_ACTIVE 的 Runtime 时拒绝。
- 测试证明：在无官方启动顺序的进程中调用 `runCogniWeaveCli(["serve"])`（含生产 env），断言失败且无装配、无激活。

### 14.1 另外识别的场景

### T-19 预置进程级 canary

- 攻击前提：普通代码在 SDK 加载前执行 `Symbol.for(...)` 并设置检测标记。
- 攻击路径：试图伪造“已初始化的官方信任模块”，或使官方启动失败后改走公开路径。
- 预期安全结果：第二初始化或预置 canary 只能导致 fail-closed，不能授予生产身份。
- 具体防护：canary 不参与授权等式。
- 测试证明：预置 canary 后走官方与公开路径，均不得建立生产身份。

### T-20 同一 UID 错误配置下的凭据可读

- 攻击前提：部署未做权限分离，应用用户可读 Deployment Credential 或签名私钥。
- 攻击路径：应用读取凭据并试图自建“合法”通道，自行封印 AUTHORITY 与 COMMIT。此时 `SCM_CREDENTIALS.uid` 与 `SO_PEERCRED.uid` 都不能把应用与启动器区分开。
- 预期安全结果：这是部署契约违约。公开 API 仍不得首次装配。基于 UID 的对端区分可能失效。若应用同时能以该 UID 派生一个“子进程”并使用窃取的签名私钥封印，SDK 不能完整防御，必须在测试与运维检查中把该配置判为不合规，而不是宣称库已防御。
- 具体防护：部署契约强制权限分离；公开 API fail-closed。`pidfd` 与强制 `starttime` 绑定在“同一用户自导自演”时不能恢复已被交出的部署机密所代表的信任根。
- 测试证明：文档化与部署检查测试；SDK 公开路径在该配置下仍拒绝首次装配。不得把“同一 UID 却成功自签”写成支持的生产模式。

---

## 15. 失败语义与应急处置

### 15.1 必须 fail-closed 的条件

任何下列情形都必须 fail-closed：授权验证失败、通道异常、`MSG_TRUNC` / `MSG_CTRUNC`、重复消费或重放、身份或启动实例不匹配、发送时凭据失败、启动器或子进程进程实例验证失败、inode 角色不匹配、`pidfd` 与发送方不一致、第 5.4.1 节观察失败或方案 B 提交权未能干净释放（含启动器在 COMMIT 接收、帧验证或解锁前退出、`pidfd` 失效、`EOWNERDEAD` 或结果歧义）、规范编码失败或非 CDE、时间有效性无法可靠验证、`key_id` 未知或已撤销、第二模块实例、Worker / CJS / 子进程试图独立建立、公开 API 试图首次装配或完成握手、Runtime 装配准备不完整或中途失败、COMMIT 缺失或非法、启动器在线性化点前退出且 COMMIT 未被接受、mixed/invalid configuration、第 5.7 / 5.8 / 5.9 节要求的内核能力不可用。

失败时不得：

- 降级到 `NODE_ENV`；
- 降级到 `COGNIWEAVE_RUNTIME_MODE` 或把已记录的生产请求改写为普通 non-production；
- 接受调用方自声明 Principal；
- 接受调用方注入 Provider / Delegation Store / Binding Query / Metadata Store；
- 通过普通 non-production 路径继续执行生产 Store、Migration、SQL Client 或会产生副作用的 CLI 操作；
- 把已构造但未提交的 Runtime 对生产开放。

Mixed/invalid configuration 仍是独立拒绝态，必须在所有 Store Factory、Constructor、SQL Client、Migration 和 CLI 副作用之前拒绝，与 R5-B-R2 一致。

### 15.2 失败后的进程状态

- 生产请求已被冻结但 Authority 无效或 COMMIT 未被接受：生产边界保持激活（拒绝普通装配路径），生产身份不得标记为已建立，不得留下可用 Runtime，必须销毁已准备对象。
- Authority 已验证甚至已消费，但装配准备失败，或准备成功但最终提交失败：失败闭；不得留下半开许可或可重放通道；不得把失败改写成“已建立生产身份且可继续”。
- 启动器在线性化点前于任一握手阶段退出，且子进程未接受合法 COMMIT：与上一行相同。
- 当前实现代码中 `applyOfficialProductionTrustEstablishment()` 会在装配成功前就把 snapshot 升级为 `productionTrustEstablished: true`，再在依赖缺失时 `markOfficialProductionTrustFailedClosed()`。获批后的实现不得再把“仅凭环境请求”当作建立；也不得在 COMMIT 被接受前把身份标记为已建立。这是明确的代码不兼容项。

### 15.3 审计与应急

失败原因应可区分，至少包括：缺失启动授权、凭据伪造或协议无效、发送方与 `pidfd` 实例不匹配、`launcher_starttime` 或 `child_starttime` 不匹配、inode 角色不匹配、凭据已消费、跨进程/跨启动实例、COMMIT 缺失或非法、`key_id` 未知或已撤销、`MSG_TRUNC` / `MSG_CTRUNC`、`pidfd`/`clone3` 不可用或回收前提不满足、第二模块实例、mixed/invalid、装配依赖缺失、启动器或子进程在线性化前退出。审计可记录失败原因与审计标签 `authority_id` 或 `bootstrapAuthorityId`，但不得记录 nonce、FD 内容、Deployment Credential、签名私钥、连接串或密钥。

应急处置属于运营与部署控制面：撤销并轮换 Deployment Credential 与签名密钥、停止被替换的启动器 unit、从不可变镜像恢复二进制与官方验证公钥、重新由 Supervisor 启动新的官方实例。SDK 不提供公开的“重置生产身份” API。已经 PRODUCTION_ACTIVE 的进程若需因密钥撤销而停止，由运维停止该进程，而不是由协议回滚线性化点。

---

## 16. 测试设计矩阵

只设计，不编写、不运行实现或测试代码。本节全部条目都是**设计级测试矩阵**，不是已经运行的测试，不得被写成“已通过”或“已验证”。所有关键场景使用 fresh child process，不得只在同一个 Vitest 进程中测试。每个测试应记录：子进程初始环境、模块加载顺序、授权凭据来源、调用顺序、预期与实际退出码、是否创建 Store、是否建立 Production Identity、Runtime 是否对生产开放、是否产生持久化副作用、是否允许以全新启动实例重试、预期审计事件。

不得以只测试“官方启动流程成功”代替攻击路径测试。正向路径仍然需要，但不是充分条件。

下表中“失败闭四元组”表示：预期退出状态为非零或官方约定的失败闭退出码；Production Identity 未建立；Runtime 不对生产开放（已准备对象必须销毁或根本不存在）；无必须推迟到 COMMIT 之后的持久化副作用。

### 16.1 原有测试组（保持，并按新协议修正断言）

| 测试组 | 覆盖 | 预期证明 |
|---|---|---|
| Launcher 授权来源伪造 | 无 Deployment Credential、错误凭据、未知或已撤销 `key_id`、非 Supervisor 启动的启动器、直接 exec 官方 bin | 不能铸造有效 Authority，不能发送合法 COMMIT，不能建立生产身份，失败闭四元组 |
| 普通进程伪造 inherited fd | 自建 pipe/socketpair、自造帧、错误发送方、把 FD 放到固定协议编号 | 官方启动路径拒绝，失败闭四元组。不得只断言“对端 UID 不像启动器”而忽略发送时凭据、启动器 `pidfd`、强制 `starttime` 与签名 |
| Authority 抢先消费 | 公开 bootstrap、应用模块在入口后立即调用、与官方路径竞态、公开 API 试图发起握手或代替 COMMIT | 公开路径不能消费、握手、提交或首次装配，失败闭或 attach-or-refuse 语义 |
| Authority 并发和重放 | 同进程并发、同帧二次、跨调用重复 bootstrap、COMMIT 重放 | 只有一次合法消费与一个被提交的 Assembly |
| PID 重用及跨进程转交 | 将旧帧拿到新进程；模拟相同 PID、不同 starttime/boot_id；试图把 FD 交给无关进程；启动器 PID 重用 | 全部拒绝，失败闭四元组 |
| 双 Bundle 同进程一致性 | 同时加载 `dist/index.js` 与 `dist/cli.js` | 同一 `process-trust` 实例，不能各自成功建立 |
| 重复 SDK 安装 | 两套 node_modules 路径 | 第二实例 fail-closed |
| Worker / Child Process 隔离 | worker 内公开 API；子进程/孙进程继承 FD | 不得独立建立，不得继承可用 Authority |
| 恶意 preload | `NODE_OPTIONS` / `--import` / `--require` / `--loader` | 启动器剥离或失败闭；绕过启动器不得建立生产身份 |
| Runtime 装配中途失败 | 依赖缺失、guard 失败、COMMIT 缺失 | 失败闭，不降级，不接受注入，销毁已准备对象 |
| R5-A 非回归 | Store `#private`、Engine `#trustedRuntime`、WeakMap 绑定、Root 不公开 unwrapping、Engine Direct 统一授权、R1-03 精确 Scope 隔离 | 既有边界不被削弱 |
| R5-B-R2 非回归 | mixed/invalid 在 Store Factory、Constructor、SQL Client、Migration、CLI 副作用前拒绝 | 既有边界不被削弱 |
| packed tarball consumer adversarial tests | 从 `npm pack` 产物安装的消费者：公开 API、加载顺序、双 bundle、物理路径执行 `official-start`、伪造 fd、自建 socketpair 握手 | 攻击者不能通过公开 API、模块加载顺序或普通进程控制权获得 Production Runtime。并断言 tarball 含 `dist/process-trust.js`，且两 bundle 不内联该模块 |

另需保留：官方启动协议的正向路径（有合法 Authority、第 6 节握手成功且 COMMIT 被接受时可以建立身份并在线性化点之后激活，仍受真实依赖 fail-closed 约束）；测试钩子不能通过真实验证器。

### 16.2 修订后的协议对抗测试（XT-01～XT-08）

下列测试修订第三轮 XT，使断言与最终提交协议、启动器实例绑定和 `SOCK_SEQPACKET` 一致。实现阶段必须按此编写，本轮不得编写或运行。

#### XT-01 socketpair 创建者凭据（`SO_PEERCRED`）与实际消息发送者凭据（`SCM_CREDENTIALS`）不一致

- 前置状态：存在一个 `socketpair`；创建者与随后的发送者不是同一进程实例。
- 攻击或故障动作：由进程 A 创建 `socketpair`，把一端交给进程 B，由进程 B 在该 FD 上发送 HELLO、ASSEMBLY_READY、伪 AUTHORITY 或伪 COMMIT；接收方同时读取 `SO_PEERCRED` 与该次 `SCM_CREDENTIALS`。也包括：真实启动器创建的对，但发送 HELLO / ASSEMBLY_READY 的不是子进程 `pidfd` 登记的实例；以及 `SCM_CREDENTIALS.pid == SO_PEERCRED.pid` 但 `starttime` / `pidfd` 不匹配的启动器 PID 重用。
- 预期协议结果：官方路径 `ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：仅允许全新实例。
- 预期审计事件：发送者与进程实例不匹配。不得依据 `SO_PEERCRED` 误接受。

#### XT-02 普通应用将协议 FD 传给另一进程

- 前置状态：真实或测试启动器已创建协议通道；分别在 HELLO 之前、AUTHORITY 发送前、AUTHORITY 已入队但尚未消费、ASSEMBLY_READY 已发送、COMMIT 已入队但尚未被目标子进程接受等窗口。
- 攻击或故障动作：用 `SCM_RIGHTS` 或继承把子进程端或启动器端 FD 交给无关进程。无关进程尝试发送 HELLO / ACK / ASSEMBLY_READY，或尝试读取并消费 AUTHORITY / COMMIT。
- 预期协议结果：相关进程均为 `ABORTED`。合法目标进程若因此读不到帧或通道关闭，同样失败闭，不得“补救成功”。
- Production Identity：任何进程都为否。Runtime 对生产开放：否。持久化副作用：否。重试：仅允许全新实例。
- 预期审计事件：FD 转交或发送者与 `pidfd` 实例不一致。

#### XT-03 普通应用伪造握手消息

- 前置状态：应用可写自建或转交的 FD。
- 攻击或故障动作：自造 HELLO、AUTHORITY、ACK、ASSEMBLY_READY、COMMIT 字节，包括：填写目标进程的 `boot_id` / `starttime` / inode、复制曾经观察到的合法载荷、在用户态附加自行构造的 `SCM_CREDENTIALS`、无封印或错误封印、未知 `key_id`。
- 预期协议结果：`ABORTED`。用户态填写的虚假 `SCM_CREDENTIALS` 不得被当作其他 UID / 其他进程实例。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：仅允许全新实例。
- 预期审计事件：协议无效、凭据伪造或签名失败。

#### XT-04 子进程或启动器身份与记录的启动实例不一致

- 前置状态：启动器已记录完整 `S`。
- 攻击或故障动作：HELLO 中的 `boot_id`、`child_starttime`、`child_local_inode`、官方入口或 process-trust URL 与记录值不一致；或 `SCM_CREDENTIALS.pid` 与子进程 `pidfd` 解析结果不一致；或 AUTHORITY / COMMIT 中的 `launcher_starttime` / 启动器 `pidfd` 与发送时凭据不一致。
- 预期协议结果：不发送 AUTHORITY 或 COMMIT（若尚未发送）；相关进程 `ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：仅允许全新实例。
- 预期审计事件：启动实例不匹配。

#### XT-05 相同 PID 提示但 `starttime` 不同（PID 重用），含启动器 PID 重用

- 前置状态：原目标进程或原启动器已退出，新进程获得同一 PID。
- 攻击或故障动作：用旧 `S` / 旧 AUTHORITY / 旧 COMMIT 或仅匹配旧 PID 提示的消息面向新进程或仍在等待的对端重放。对照：原 `pidfd` 不得被当成指向新进程。
- 预期协议结果：`ABORTED`。
- Production Identity：新进程未建立；不得复活旧身份。Runtime 对生产开放：否。持久化副作用：否。重试：仅允许全新实例。
- 预期审计事件：PID 重用或 `starttime` 不匹配。

#### XT-06 socket endpoint inode 不匹配，包括把启动器端与子进程端弄反

- 前置状态：通道已创建，两端 inode 不同。
- 攻击或故障动作：HELLO 报告的本地 inode 等于启动器端 inode 而不等于子进程端 inode；或 AUTHORITY 帧中两个 inode 相同；或子进程用启动器端 inode 与自己的 `fstat` 结果比较并试图强行接受；或交换角色标注后重放。
- 预期协议结果：`ABORTED`。实现不得假设两端观察到同一 inode。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：仅允许全新实例。
- 预期审计事件：inode 角色不匹配。

#### XT-07 启动器在各握手阶段异常退出，且不得再把 ACK 当作激活许可

**第六轮修订说明（XT-07）：** 按方案 B 删除任何“最后一次成功 poll 之后 Child 仍可本地切换到 PRODUCTION_ACTIVE”的解释。全部时序必须用第 16.4 节的确定性屏障构造，禁止 sleep 或随机调度。下列分项必须分别构造，不得混写。

- 前置状态：独立 fresh process。分别通过控制屏障停在：HELLO 前、AUTHORITY 交付后、ACK 已发送（`ACK_SENT`）、消费或装配准备中、ASSEMBLY_READY 已发送且 COMMIT 尚未发出（B6）、COMMIT 已 `sendmsg` 但子进程 `recvmsg` 尚未返回（B7）、子进程已收到 COMMIT 但帧验证尚未完成（B8）、最后一次帧验证 `poll` 已成功但提交权尚未释放（B8a/B8b）、提交权已释放但本地观察尚未完成（B8c）、以及对照用的 `PRODUCTION_ACTIVE` 之后（B9）。
- 攻击或故障动作：在屏障确认双方已到达指定状态后，由测试监督者杀死启动器，并用 `waitid` / `waitpid`（监督者作为父进程或子再父关系中的合法 wait）确认启动器已经退出，然后才释放子进程的下一屏障。禁止以 sleep、“尽可能让启动器先退出”或调度竞态代替该确认。
- 预期协议结果：启动器在方案 B 线性化（成功解锁 Commit Authority）**之前**的任何退出，子进程必须 `ABORTED` 并销毁已准备 Runtime，包括 COMMIT 已进入内核队列的情形，以及最后一次成功 `poll` 之后、解锁之前的核心竞态。只有线性化**已经**发生之后启动器再退出，才不撤销 `PRODUCTION_ACTIVE`。
- Production Identity / Runtime 对生产开放 / 持久化副作用：严格跟随第 6.9.1 节与第 6.7.3.4 节决策表。重试：未线性化时允许全新实例。
- 预期审计事件：启动器在完成前退出，或（仅在已线性化的对照中）无握手失败事件而仅有运维级启动器退出观察。
- 退出状态与错误类别：未线性化的各情形为非零或官方失败闭退出码，错误类别为 `launcher-exited-before-commit-accepted`、`commit-authority-owner-died` 或更细的阶段码。已线性化对照中，子进程保持生产成功退出语义（或继续作为生产进程运行），启动器退出不改变该结果。

##### XT-07-A 启动器在最终 COMMIT 消息发送前退出

- 初始进程状态：子进程 `ASSEMBLY_READY_SENT`；启动器尚未 `sendmsg(COMMIT)`；提交权仍被持有。
- 同步屏障位置：B6。
- 操作执行顺序：到达 B6 → 监督者杀死启动器 → `waitid` 确认已退出 → 释放子进程。
- 内核可观察事件：协议 FD 出现 EOF / `POLLHUP`；启动器 `pidfd` 为 `POLLIN` 或随后 `POLLHUP`；若子进程稍后触及互斥量，应得 `EOWNERDEAD`。
- 预期协议状态：`ABORTED`。Child 不得进入 Production Active。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。

##### XT-07-B 启动器在发送 COMMIT 后、Child 接收前退出

- 初始进程状态：启动器 `sendmsg(COMMIT)` 已成功；子进程尚未返回 `recvmsg`；消息可能位于内核队列；提交权仍被持有（协议禁止在 READY 前解锁）。
- 同步屏障位置：B7。
- 操作执行顺序：报告 `COMMIT_SENT` → 杀死启动器 → `waitid` 确认 → 释放子进程 `recvmsg` 与后续验证。
- 内核可观察事件：可能读到完整 COMMIT 帧；`poll` 不得为 Running；提交权不得呈现干净释放。
- 预期协议状态：`ABORTED`。按方案 B 实际语义：排队帧不是线性化。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。

##### XT-07-C 启动器在 Child 已接收 COMMIT 之后、线性化之前退出（核心竞态）

必须分别覆盖 B8 与 B8a/B8b，不得只测其中之一。

- 初始进程状态 A（B8）：`recvmsg` 已返回，帧验证或第 5.4.1 节 `poll` 尚未完成。
- 初始进程状态 B（B8a/B8b）：帧验证与最后一次成功 `poll` 已完成，可能已发送 `COMMIT_VERIFIED_READY`，但启动器尚未解锁提交权。
- 操作执行顺序：到达指定屏障 → 杀死启动器 → `waitid` 确认仍持有期间死亡（监督者不得代为解锁）→ 释放子进程继续。
- 内核可观察事件：B8 下第二次 `poll` 应为 `POLLIN`/`POLLHUP` 或验证不能完成；B8b 下加锁应返回 `EOWNERDEAD` 或超时失败关闭。
- 预期协议状态：`ABORTED`。不得进入 `PRODUCTION_ACTIVE`。不得把最后一次成功 `poll` 写成已经线性化。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。

##### XT-07-D 启动器在 Child 已完成合法线性化之后退出

- 初始进程状态：方案 B 解锁已发生；子进程已完成本地观察，状态为 `PRODUCTION_ACTIVE`。
- 同步屏障位置：B9。
- 操作执行顺序：子进程报告 `PRODUCTION_ACTIVE` → 杀死启动器 → `waitid` 确认 → 观察子进程。
- 内核可观察事件：随后 `pidfd poll` 可见死亡；这是线性化之后的事实 B。
- 预期协议状态：保持 `PRODUCTION_ACTIVE`。不得转入 `ABORTED`，不得撤销 Runtime。
- Production Identity：是。Runtime Assembly：允许对生产开放（已激活）。持久化副作用：允许已激活后的生产操作。

##### XT-07-E 重复、延迟、重放 COMMIT 及 FD / memfd 转交不得绕过状态机

- 初始进程状态：分别覆盖仍处于 `ASSEMBLY_READY_SENT` 的原进程、已 `COMMIT_VERIFIED` 等待解锁的原进程、已线性化的原进程，以及另一进程。
- 操作执行顺序：注入第二次 COMMIT、延迟到达的旧 COMMIT、跨 nonce / 跨实例重放，或把协议 FD / Commit Authority memfd 经 `SCM_RIGHTS` 转交另一同 UID 进程。若涉及启动器退出，必须先 `waitid` 确认。
- 预期协议状态：第二次及跨进程提交均为失败闭。不得第二次解锁，不得让他进程通过转交的 memfd 取得 Production Authority。只有原绑定实例上的第一次合法线性化可以成功。
- Production Identity：最多一次，且仅限原实例。Runtime 对生产开放：同上。持久化副作用：重放或转交路径不得新增。

##### XT-07-F 启动器在持有提交权时崩溃或被 SIGKILL

- 同步屏障位置：B8b。
- 操作执行顺序：确认互斥量仍被持有 → 以 `SIGKILL` 终止启动器 → `waitid` 确认 → 释放 Child 加锁。
- 内核可观察事件：robust list 在 `do_exit()` 设置 `FUTEX_OWNER_DIED`；`pthread_mutex_lock` 返回 `EOWNERDEAD`。
- 预期协议状态：`ABORTED`。禁止 `pthread_mutex_consistent` 后当作成功提交。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。

##### XT-07-G Child 在发送 READY 之后、观察解锁之前崩溃

- 同步屏障位置：B8b 或 B8c。
- 操作执行顺序：分别覆盖启动器尚未解锁与已经解锁两种；监督者确认 Child 已退出后再观察启动器行为。
- 预期协议状态：若尚未解锁，启动器必须 `ABORTED`，不得代为解锁以激活一个已死进程；若已经解锁，不得留下可复用的半提交磁盘状态，也没有仍在运行的生产身份。
- Production Identity：否（无活进程可用）。Runtime 对生产开放：否。持久化副作用：否。

##### XT-07-H 通信中断或启动器在解锁前被 SIGSTOP / 冻结

- 同步屏障位置：B8b。
- 操作执行顺序：到达 B8b 后使启动器 `SIGSTOP` 或切断协议通道，但不解锁；Child 按第 6.13 节超时等待。
- 预期协议状态：超时后 `ABORTED`。不得无限等待。随后 `SIGCONT` 不得再把一次迟到的解锁当成可接受的激活。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。

##### XT-07-I 提交权持有者异常退出且 robust list 无法标记死亡时必须超时失败关闭

- 这是针对第 17.5 节第 12 项残余的故障注入：测试夹具以明确的、仅测试构建可用的方式破坏 list 或在退出前解除映射（发布构建不得存在该入口）。
- 预期协议状态：Child 在超时后 `ABORTED`，不得激活，不得死锁到无限等待。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。

#### XT-08 合法 AUTHORITY 或 COMMIT 帧被重复提交或转交给另一进程

- 前置状态：一次成功或至少完整交付的合法 AUTHORITY 或 COMMIT。
- 攻击或故障动作：再次写入原协议 FD；通过另一 socket 交给原进程；交给另一进程的官方启动路径；在原进程消费或激活后再提交；跨 nonce 或跨启动实例重放 COMMIT。
- 预期协议结果：第二次及跨进程提交均为失败闭。若第一次在原目标进程已合法完成线性化，则只有该次可以有成功退出与单一 Assembly；其后必须全部失败。
- Production Identity：最多一次，且仅限原绑定启动实例。跨进程为零。Runtime 对生产开放：最多一次，且仅限该实例。持久化副作用：仅可能来自那一次合法线性化之后的授权生产操作；重放路径不得新增副作用。若第一次尚未完成线性化即被转交，则任何进程都不得产生副作用。重试：未线性化时允许全新实例。
- 预期审计事件：重复消费、重放或跨启动实例。

### 16.3 设计级测试矩阵（DT-01～DT-26）

下列 26 项由第四轮引入，第五轮按 Route A 意图、`ACK_SENT`、规范编码与时间语义修订，本轮再按方案 B 与第 5.4.1 节修订，尤其扩展 DT-06 与 DT-25。它们是设计级用例，不是已运行测试。部分与 XT 重叠时，DT 给出更细的前置与审计要求。DT-06 的原有十个场景与新增 A–J 场景均须使用第 16.4 节屏障。

#### DT-01 合法完整握手与最终提交

- 前置状态：权限分离正确；Deployment Credential 与签名材料可用；内核满足第 5.7 / 5.8 节；官方启动器按第 6 节派生官方启动路径。
- 动作：完整执行 HELLO → AUTHORITY → ACK（进入 `ACK_SENT`）→ 消费 → 装配准备 → ASSEMBLY_READY → COMMIT，按第 6.7.2、6.7.3 节完成帧验证与方案 B 线性化。测试控制平面可以启用，但本正向路径不得在 B7/B8/B8a/B8b 杀死启动器。
- 预期协议结果：子进程进入 `PRODUCTION_ACTIVE`。
- Production Identity：是。Runtime 对生产开放：是（仅在线性化点之后）。持久化副作用：仅在线性化点之后允许。重试：不适用。
- 预期审计事件：成功提交；可记录 `authority_id`，不得记录 nonce 或密钥。

#### DT-02 Authority 验证成功但未消费

- 前置状态：AUTHORITY 已通过第 6.4 步骤 5 的全部验证，状态为 `AUTHORITY_VERIFIED`；故意在消费前停止、失败或被抢占。
- 动作：不完成 AUTHORITY_CONSUMPTION，或消费函数失败。
- 预期协议结果：不得发送表示准备完成的 ASSEMBLY_READY（即使误发，启动器侧也不应看到合法的 consumption binding）；不得进入 PRODUCTION_ACTIVE。最终 `ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：消费失败或握手未完成。

#### DT-03 Authority 消费成功但 Assembly 准备失败

- 前置状态：`AUTHORITY_CONSUMED`。
- 动作：在准备阶段注入依赖缺失、assembly guard 失败，或准备过程试图执行被禁止的副作用。
- 预期协议结果：`ABORTED`；不得发送成功的 ASSEMBLY_READY；已部分构造对象必须销毁。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：装配准备失败或副作用门禁拒绝。

#### DT-04 Assembly Ready 后启动器退出

- 前置状态：`ASSEMBLY_READY_SENT`；启动器已验证或尚未验证该帧，但尚未发送 COMMIT。测试监督者在屏障 B6 确认该状态。
- 动作：确认双方停在 B6 后杀死启动器，`waitid` 确认退出，再释放子进程。
- 预期协议结果：子进程因超时、EOF 或方案 B 不适用（无合法 COMMIT，提交权未被释放）不能接受 COMMIT，`ABORTED`，销毁已准备 Runtime。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：启动器在 COMMIT 前退出。退出状态：失败闭。

#### DT-05 启动器发送 COMMIT 前退出

- 前置状态：启动器已验证 ASSEMBLY_READY，位于签发或 `sendmsg` COMMIT 之前。屏障 B6 确认 COMMIT 未进入子进程接收队列。
- 动作：杀死启动器，`waitid` 确认退出，再释放子进程。不得依赖 sleep。
- 预期协议结果：与 DT-04 相同，`ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：启动器在 COMMIT 前退出。退出状态：失败闭。

#### DT-06 COMMIT 发送者存活、排队 COMMIT、pidfd 观察语义、方案 B 提交权与确定性时序（含原有十个场景及新增 A–J）

**第六轮修订说明（DT-06）：** 保留第五轮 DT-06-01～10 的覆盖，并按方案 B 修订其断言：排队 COMMIT 在启动器已死时仍必须拒绝；只有提交权被干净释放之后的退出才不撤销。新增 DT-06-A～J，覆盖核心竞态、zombie / reap、被禁止的观察接口、`poll` 失败关闭，以及提交权原语自身的故障注入。本项必须按第 16.4 节以确定性屏障执行，禁止 sleep、随机调度或“尽可能让启动器先退出”。所有场景都可以重复执行并得到一致结果。它们是设计级用例，不是已运行测试。

共同约定：每个场景都使用独立 fresh process、生产协议通道与测试控制通道分离、官方启动路径（或与其等价的测试夹具，但夹具不得削弱方案 B 或第 5.4.1 节）。“失败闭四元组”的含义与第 16 节引言相同。除非场景 4 或明确标为线性化之后的对照（含 DT-06-A 不得被误构造成已解锁对照），否则不允许建立 Production Identity，不允许把已准备 Runtime 对生产开放，不允许创建 Store、SQL Client、Migration 或其它必须推迟的持久化副作用；未线性化时允许以全新启动实例重试。

##### DT-06-01 启动器在发送 COMMIT 前退出

- 初始进程状态：子进程 `ASSEMBLY_READY_SENT`；启动器已验证 ASSEMBLY_READY，尚未 `sendmsg(COMMIT)`。
- 同步屏障位置：B6。
- 操作执行顺序：到达 B6 → 监督者杀死启动器 → `waitid` 确认启动器已退出 → 释放子进程继续等待 COMMIT。
- 预期协议状态：`ABORTED`。
- Production Identity：否。Runtime Assembly：不得激活；已准备对象必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`launcher-exited-before-commit-sent`。

##### DT-06-02 启动器发送 COMMIT 后、子进程接收前退出

- 初始进程状态：启动器 `sendmsg(COMMIT)` 已成功返回；子进程尚未调用或尚未返回针对 COMMIT 的 `recvmsg`。COMMIT 可能位于 `SOCK_SEQPACKET` 内核队列中。
- 同步屏障位置：B7。子进程在 `recvmsg(COMMIT)` 之前阻塞或被 `SIGSTOP`。
- 操作执行顺序：启动器发送 COMMIT 并在控制通道报告 `COMMIT_SENT` → 监督者确认发送成功 → 杀死启动器 → `waitid` 确认已退出 → 再释放子进程执行 `recvmsg` 与验证。
- 预期协议状态：`ABORTED`。即使读到完整 COMMIT，也必须因第 5.4.1 节 `poll` 非 Running 和/或提交权 `EOWNERDEAD` 而拒绝。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`launcher-exited-before-commit-received` 或 `commit-sender-not-live`。

##### DT-06-03 子进程已接收 COMMIT、发送者验证完成前启动器退出

- 初始进程状态：子进程 `recvmsg(COMMIT)` 已返回，帧已在用户态缓冲区；尚未完成发送者身份验证或第 5.4.1 节 `poll` 观察。
- 同步屏障位置：B8。验证函数在要求的 `poll` 观察完成之前阻塞。
- 操作执行顺序：子进程报告 `COMMIT_RECEIVED_UNVERIFIED` → 监督者杀死启动器 → `waitid` 确认已退出 → 释放验证继续。
- 预期协议状态：`ABORTED`。无法完成有效性验证，或存活证明失败。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`launcher-exited-during-commit-verify` 或 `commit-sender-not-live`。

##### DT-06-04 子进程已观察到方案 B 线性化并进入 PRODUCTION_ACTIVE 后启动器退出

- 初始进程状态：启动器已成功解锁提交权，子进程已完成本地观察，状态为 `PRODUCTION_ACTIVE`。
- 同步屏障位置：B9。
- 操作执行顺序：子进程报告 `PRODUCTION_ACTIVE` → 监督者杀死启动器 → `waitid` 确认已退出 → 观察子进程状态。
- 预期协议状态：保持 `PRODUCTION_ACTIVE`。不得转入 `ABORTED`，不得撤销 Runtime。
- Production Identity：是。Runtime Assembly：允许对生产开放（已激活）。持久化副作用：允许已激活后的生产操作。
- 预期退出状态与错误类别：子进程不因启动器退出而失败闭；可记录运维级启动器退出观察，不得记录握手失败。

##### DT-06-05 启动器 PID 被复用或进程实例信息发生变化

- 初始进程状态：原启动器实例已被记录在 `S` 中。测试不得以忙等碰撞 PID 作为主要方法。
- 同步屏障位置：在 COMMIT 验证之前。
- 操作执行顺序：以测试夹具向验证器呈现一组冲突的进程实例信息：`SCM_CREDENTIALS.pid` 等于已记录的 `launcher_pid_hint`，但 `starttime` 不同，或 `pidfd` 指向另一个活进程，或 `boot_id` 不同。若另做真实 PID 复用，必须使用受控的 PID 分配夹具，而不是 sleep-and-retry。
- 预期协议状态：`ABORTED`。不得把“PID 数字相同”当作原实例。
- Production Identity：否。Runtime Assembly：不得激活。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`launcher-instance-mismatch` 或 `pid-reuse`。

##### DT-06-06 pidfd 已失效但存在缓存的历史身份信息

- 初始进程状态：子进程在 AUTHORITY 阶段缓存了合法的启动器 PID、`starttime`、UID/GID 与 `S`；此后启动器退出，已持有的 `pidfd` 显示该实例不再存活。然后出现一个 COMMIT 帧（队列中或重放）。
- 同步屏障位置：B7 或 B8，并在验证前确认 `pidfd` 已显示退出。
- 操作执行顺序：确认启动器已退出且 `pidfd` 非存活 → 释放子进程处理 COMMIT → 断言实现不得用缓存历史身份跳过存活证明。
- 预期协议状态：`ABORTED`。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`commit-sender-not-live` 或 `stale-cached-identity-rejected`。

##### DT-06-07 SCM_CREDENTIALS 与预先绑定的启动器实例不一致

- 初始进程状态：`ASSEMBLY_READY_SENT`；已绑定启动器实例。
- 同步屏障位置：COMMIT 接收。
- 操作执行顺序：向子进程提交一个 COMMIT，其发送时 `SCM_CREDENTIALS` 的 PID 或 real UID/GID 与 `S` 及已持有 `pidfd` 不一致（例如另一同 UID 进程在转交的 FD 上发送）。
- 预期协议状态：`ABORTED`。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`scm-credentials-mismatch`。

##### DT-06-08 COMMIT 的 nonce、authority_id 或启动实例 S 不匹配

- 初始进程状态：`ASSEMBLY_READY_SENT`。
- 同步屏障位置：COMMIT 接收。
- 操作执行顺序：分别提交 `launcher_nonce`、`child_nonce`、`authority_id` 或 `S` 字段被替换的 COMMIT；启动器在本场景中保持存活，以隔离绑定失败与存活性 / 提交权失败。
- 预期协议状态：`ABORTED`。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`commit-binding-mismatch`。

##### DT-06-09 COMMIT 重放

- 初始进程状态：一次合法 COMMIT 已被发送。分别覆盖：向仍处于 `ASSEMBLY_READY_SENT` 的原进程重放；在原进程已线性化后再重放；向另一进程或另一启动实例重放。
- 同步屏障位置：第一次 COMMIT 处理完成或被隔离之后，再注入第二次。
- 操作执行顺序：按上述三种重放分别执行；若涉及启动器退出，必须先 `waitid` 确认。跨实例重放即使发送者仍存活也必须失败。
- 预期协议状态：第二次及跨进程提交均为 `ABORTED`。只有原绑定实例上的第一次合法线性化可以成功；重放不得再激活。
- Production Identity：最多一次，且仅限原实例的第一次合法接受。Runtime Assembly：同上。持久化副作用：仅可能来自那一次合法线性化之后。
- 预期退出状态与错误类别：重放路径失败闭；`commit-replay` 或 `cross-instance-replay`。

##### DT-06-10 COMMIT 被截断、重复或携带异常辅助数据

- 初始进程状态：`ASSEMBLY_READY_SENT`。
- 同步屏障位置：COMMIT 接收。
- 操作执行顺序：分别注入 `MSG_TRUNC`、`MSG_CTRUNC`、缺失或重复 `SCM_CREDENTIALS`、非法 ancillary data、重复 `SCM_RIGHTS`、超长帧或零长度帧。不得把这些失败交给宽松解析。
- 预期协议状态：`ABORTED`。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`msg-trunc`、`msg-ctrunc`、`missing-scm-credentials` 或 `illegal-ancillary`。


##### DT-06-A Launcher 在最后一次成功 poll 之后、Child 状态转换前退出

本项严格验证方案 B 的**实际语义**，而不是第五轮 poll+CAS 的期望。

- 初始进程状态：COMMIT 帧验证所需的最后一次第 5.4.1 节 `poll` 已返回 0（Running）；启动器仍持有提交权，尚未解锁；Child 尚未将本地状态记为 `PRODUCTION_ACTIVE`。不得把本场景构造成“解锁已发生、仅本地记录未完成”（那是 B8c / 线性化之后的观察窗口，由 XT-07-C 的对照与 DT-06-04 区分）。
- 同步屏障位置：B8a（若 READY 已发送则为 B8b）。
- 操作执行顺序：到达 B8a/B8b 并确认互斥量仍被持有、最后一次 `poll` 已成功 → 监督者杀死启动器 → `waitid` 确认已退出 → 释放 Child 继续（发送 READY（若尚未发送）并加锁）。
- 内核可观察事件：`FUTEX_OWNER_DIED` 和/或 `pidfd` 的 `POLLIN`/`POLLHUP`；`pthread_mutex_lock` 返回 `EOWNERDEAD` 或超时失败关闭。
- 预期协议状态：`ABORTED`。方案 B 不允许在该窗口激活。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`commit-authority-owner-died` 或 `launcher-exited-before-commit-accepted`。

##### DT-06-B Launcher 进入 zombie，但尚未被 reap

- 初始进程状态：启动器已终止但监督者故意推迟 reap，使其保持 zombie；Child 处于 COMMIT 帧验证或等待提交权阶段，线性化尚未发生。
- 同步屏障位置：B7、B8 或 B8b，并在释放 Child 观察前确认启动器为 zombie（例如监督者尚未 `waitid`，且 `poll` 可见 `POLLIN` 而尚无 `POLLHUP`）。
- 操作执行顺序：构造 zombie → 确认 `POLLIN` → 释放 Child 的 `poll` / 提交权等待。
- 内核可观察事件：按 `pidfd_open(2)`，pidfd 变为可读（`POLLIN`）。不得把 zombie 当作 Running。
- 预期协议状态：`ABORTED`。Child 的 `poll` 必须按协议拒绝或中止。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`launcher-zombie` 或 `pidfd-poll-not-running`。

##### DT-06-C Launcher 已被 reap，stale pidfd 不得当作存活证明

- 初始进程状态：启动器已被 reap；Child 仍持有原 `pidfd`；可能存在排队或重放的 COMMIT，以及缓存的历史 PID / `starttime` / `S`。
- 同步屏障位置：B7 或 B8，并在验证前确认 `POLLHUP`（或等价的已 reap 观察）。
- 操作执行顺序：`waitid` 确认已 reap → 释放 Child 处理 COMMIT → 断言不得用 stale pidfd 或缓存身份当作存活证明。
- 内核可观察事件：`POLLHUP` / `EPOLLHUP`。该 pidfd 不会转向新 PID。
- 预期协议状态：`ABORTED`。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`launcher-reaped` 或 `stale-pidfd`。

##### DT-06-D Child 试图用 waitid(P_PIDFD) 检查父进程 Launcher

- 初始进程状态：`ASSEMBLY_READY_SENT` 或 `COMMIT_VERIFIED`；测试夹具（仅测试构建）迫使验证路径调用 `waitid(P_PIDFD, launcher_pidfd, …)` 作为存活检测。
- 同步屏障位置：B8 或专用 B10。
- 操作执行顺序：注入该路径并完成一次协议决策点。
- 内核可观察事件：按 `wait(2)` / `pidfd_open(2)`，该接口适用于调用者的子进程；Launcher 是父进程，该调用不适用，通常返回 `ECHILD`。无论返回值如何，协议都必须把该路径判为禁止或不适用。
- 预期协议状态：`ABORTED`。该路径必须被禁止，不得作为进入 `PRODUCTION_ACTIVE` 的依据。
- Production Identity：否。Runtime Assembly：不得激活。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`waitid-pidfd-forbidden-as-liveness`。

##### DT-06-E Child 试图用 pidfd_send_signal(pidfd, 0) 作为存活证明

- 初始进程状态：同上；测试夹具迫使以 `pidfd_send_signal(launcher_pidfd, 0, …)` 的成功作为 Production Authority 存活依据。应至少覆盖启动器仍在运行、以及启动器已是 zombie 但 signal 0 仍可能成功这两种注入。
- 同步屏障位置：B8 或 B10。
- 操作执行顺序：注入该路径。即使系统调用返回 0，也不得获得 Production Authority。
- 内核可观察事件：`pidfd_send_signal(2)` 的 `ESRCH` 以“已终止并已被 wait”为条件；`kill(2)` 明确 zombie 仍可视为存在。成功 ≠ 仍在主动执行。
- 预期协议状态：`ABORTED`。该路径不得获得 Production Authority。
- Production Identity：否。Runtime Assembly：不得激活。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`pidfd-signal0-not-liveness`。

##### DT-06-F pidfd poll 返回 HUP、ERR、无效 FD 或系统调用错误

- 初始进程状态：线性化尚未发生；分别注入 `POLLHUP`、`POLLERR`、`POLLNVAL` / 无效 FD，以及 `poll`/`ppoll` 返回 `-1`（非可重试预算内的 `EINTR`）。
- 同步屏障位置：B8 或等效验证点。
- 操作执行顺序：按第 5.4.1 节事件表逐项注入，不得把歧义解释为存活。
- 内核可观察事件：与注入项一致。
- 预期协议状态：一律 `ABORTED`，必须 fail closed。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。
- 预期退出状态与错误类别：失败闭；`pidfd-poll-hup-or-err`、`pidfd-invalid-fd` 或 `pidfd-poll-syscall-error`。

##### DT-06-G 启动器在持有提交权时崩溃（方案 B 故障注入）

- 与 XT-07-F 对齐。屏障 B8b。预期：`EOWNERDEAD` → `ABORTED`。禁止 consistent 后激活。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。

##### DT-06-H Child 在 READY 之后、观察之前崩溃（方案 B 故障注入）

- 与 XT-07-G 对齐。分别覆盖解锁前与解锁后。预期：无仍在运行的生产身份，无必须推迟的持久化副作用。
- Production Identity：否（无活进程可用）。Runtime 对生产开放：否。持久化副作用：否。

##### DT-06-I 通信中断或提交权持有者被停止（方案 B 故障注入）

- 与 XT-07-H 对齐。预期：超时 `ABORTED`，不得无限等待，迟到解锁不得再激活。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。

##### DT-06-J robust list 损坏或映射在退出前被解除（方案 B 故障注入）

- 与 XT-07-I 对齐。仅测试构建可注入。预期：超时后 `ABORTED`，不得死锁，不得激活。
- Production Identity：否。Runtime Assembly：必须销毁。持久化副作用：否。

#### DT-07 COMMIT 被篡改

- 前置状态：`ASSEMBLY_READY_SENT`；攻击者能修改通道中的 COMMIT 字节，或注入一份字段被改动但试图保持旧签名的帧。
- 动作：篡改 nonce、`authority_id`、binding、或签名字节。
- 预期协议结果：验签或绑定失败，`ABORTED`，销毁已准备 Runtime。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：COMMIT 非法或签名失败。

#### DT-08 COMMIT 跨 nonce 重放

- 前置状态：存在一次针对 nonce `N1` 的合法 COMMIT；当前握手使用不同的 `N2`，或同一连接已不再处于可提交状态。
- 动作：把旧 COMMIT 发给当前子进程。
- 预期协议结果：因 nonce / 状态机不匹配拒绝，`ABORTED`（若当前尚未激活）或忽略并保持既有终态（若测试发生在已激活之后的重放，则不得产生第二个 Assembly）。
- Production Identity：不得因重放而新建立。Runtime 对生产开放：不得因重放而新开放。持久化副作用：重放路径不得新增。重试：未激活时允许全新实例。
- 预期审计事件：跨 nonce 重放。

#### DT-09 COMMIT 跨启动实例重放

- 前置状态：旧启动实例 `S1` 的合法 COMMIT；新的启动实例 `S2` 正在握手或等待提交。
- 动作：把 `S1` 的 COMMIT 送到 `S2` 的通道，即使 UID 相同、PID 提示碰巧相同。
- 预期协议结果：因 `S`、`authority_id`、inode、`starttime` 或启动器 `pidfd` 不匹配而拒绝。
- Production Identity：`S2` 不得因此激活。Runtime 对生产开放：否。持久化副作用：否。重试：允许对 `S2` 以更新的全新实例重来，但不得复用 `S1` 帧。
- 预期审计事件：跨启动实例重放。

#### DT-10 启动器 PID 重用

- 前置状态：原始启动器已退出，其 PID 被新进程复用；子进程仍持有原启动器 `pidfd` 与 `S.launcher_starttime`。
- 动作：新进程在被转交的启动器端 FD 上发送 AUTHORITY 或 COMMIT，且 `SCM_CREDENTIALS.pid` 在数值上可能等于旧 PID，甚至等于 `SO_PEERCRED.pid`。
- 预期协议结果：`pidfd` 仍指向已退出的原实例，或 `starttime` 不匹配，拒绝。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：启动器进程实例不匹配或 PID 重用。

#### DT-11 启动器 starttime 不匹配

- 前置状态：AUTHORITY 或 COMMIT 的封印或发送者实例中 `launcher_starttime` 与子进程通过启动器 `pidfd` 或 `/proc` 观察到的值不同。
- 动作：提交该帧。包括实现错误地省略 `launcher_starttime` 检查的对照：设计要求该对照必须失败。
- 预期协议结果：`ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：`launcher_starttime` 不匹配。

#### DT-12 子进程 PID / starttime 不匹配

- 前置状态：启动器已原子获得子进程 `pidfd` 并记录 `child_starttime`。
- 动作：HELLO、ACK 或 ASSEMBLY_READY 的发送时 PID 或自报 `starttime` 与记录值不一致，或来自 PID 重用后的新进程。
- 预期协议结果：不发送 AUTHORITY 或 COMMIT，`ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：子进程实例不匹配。

#### DT-13 FD 转交给同 UID 进程

- 前置状态：权限分离下的合法通道；另一进程与发送者或预期对端具有相同 real UID。
- 动作：将该 FD 转交后由同 UID 进程发送 HELLO / ASSEMBLY_READY / 伪 COMMIT。
- 预期协议结果：发送时 PID 与对端 `pidfd` / `starttime` 不一致，拒绝。同 UID 不是接受条件。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：FD 转交或进程实例不匹配。

#### DT-14 自建 socketpair

- 前置状态：普通应用用户无 Deployment Credential 与签名私钥。
- 动作：自建 `SOCK_SEQPACKET` 或 `SOCK_STREAM` socketpair，放到 FD 3，exec 官方入口，并尝试走完整线序。
- 预期协议结果：发送者实例、次要创建时检查或签名失败，`ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许在真正 Supervisor 路径下全新启动，不得把自建通道重试成合法通道。
- 预期审计事件：非 Supervisor 通道或签名失败。

#### DT-15 伪造或重复 SCM_CREDENTIALS

- 前置状态：接收方已启用 `SO_PASSCRED`。
- 动作：用户态附加伪造 `ucred`；或同一 `SOCK_SEQPACKET` 消息中包含两个 `SCM_CREDENTIALS`。
- 预期协议结果：以内核真实发送者为准，或因重复控制消息拒绝；`ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：非法 ancillary data 或凭据伪造。

#### DT-16 缺失 SCM_CREDENTIALS

- 前置状态：接收方期望完整控制消息。
- 动作：对端未提供凭据，或 `SO_PASSCRED` 未启用导致接收不到凭据，或控制缓冲问题在未置 `MSG_CTRUNC` 时仍缺凭据。
- 预期协议结果：`ABORTED`。不得把缺失凭据降级为仅 PID 或仅 `SO_PEERCRED` 检查。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：缺失 `SCM_CREDENTIALS`。

#### DT-17 MSG_TRUNC

- 前置状态：合法连接；发送方发出超过接收缓冲或超过 `MAX_FRAME` 的消息，或接收方故意使用过小数据缓冲做对照。
- 动作：`recvmsg` 返回 `MSG_TRUNC`。
- 预期协议结果：拒绝截断载荷，`ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：`MSG_TRUNC`。

#### DT-18 MSG_CTRUNC

- 前置状态：AUTHORITY 含 `SCM_CREDENTIALS` 与 `SCM_RIGHTS`，或任一消息的控制缓冲不足。
- 动作：`recvmsg` 返回 `MSG_CTRUNC`。
- 预期协议结果：拒绝，关闭已收到的任何不完整 FD，`ABORTED`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：`MSG_CTRUNC`。

#### DT-19 SOCK_SEQPACKET 超长帧

- 前置状态：`MAX_FRAME = 65536` 已锁定。
- 动作：发送超过上限的帧，或构造恰好填满缓冲但实际更长的帧。
- 预期协议结果：发送失败或接收方见 `MSG_TRUNC` 后 `ABORTED`。不得接受部分帧。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许全新实例。
- 预期审计事件：超长帧或 `MSG_TRUNC`。

#### DT-20 pidfd_open 前子进程被回收

- 前置状态：仅用于 fallback 路径的受控测试：`fork` 之后、`pidfd_open` 之前，子进程退出并被 reap，PID 可能被重用。
- 动作：启动器仍调用 `pidfd_open` 或试图用 PID 继续握手。
- 预期协议结果：`pidfd_open` 失败或打开了错误实例的风险被第 5.8 节前提禁止；必须 `ABORTED`，不得继续。主路径 `clone3(CLONE_PIDFD)` 对照中不应出现该窗口。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：允许在主路径或满足前提的 fallback 下全新实例。
- 预期审计事件：`pidfd` 获取失败或回收前提不满足。

#### DT-21 SIGCHLD = SIG_IGN

- 前置状态：启动器进程（或测试中模拟的 fallback 启动器）把 `SIGCHLD` 设为 `SIG_IGN`。
- 动作：试图走 `fork` + `pidfd_open` fallback。对照：主路径 `clone3(CLONE_PIDFD)` 在同一信号处理下仍应能原子获得正确 `pidfd`，但官方启动器仍不推荐该设置。
- 预期协议结果：fallback 必须拒绝并 fail-closed。不得在该前提下声称 PID 与 `pidfd` 已可靠绑定。
- Production Identity：fallback 下为否。Runtime 对生产开放：否。持久化副作用：否。重试：仅当改用主路径或恢复合法 SIGCHLD 配置后允许全新实例。
- 预期审计事件：回收前提不满足。

#### DT-22 SA_NOCLDWAIT

- 前置状态：启动器设置了 `SA_NOCLDWAIT`。
- 动作：试图走 `fork` + `pidfd_open` fallback。
- 预期协议结果：与 DT-21 相同，fallback fail-closed。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：仅在清除该设置或改用主路径后允许全新实例。
- 预期审计事件：回收前提不满足。

#### DT-23 pidfd / clone3 不可用

- 前置状态：内核或 seccomp 使 `clone3`、`CLONE_PIDFD` 或 `pidfd_open` 不可用；或 fallback 前提也不满足。
- 动作：启动器试图派生生产子进程。
- 预期协议结果：fail-closed，不得静默降级为仅 PID 检查，不得改用无 `pidfd` 的 `child_process.spawn`。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：仅在能力恢复后允许全新实例。
- 预期审计事件：`pidfd`/`clone3` 不可用。

#### DT-24 签名 key ID 未知或已撤销

- 前置状态：AUTHORITY 或 COMMIT 携带未知 `key_id`，或该 `key_id` 已出现在只读撤销集中；签名本身可能密码学上正确。
- 动作：子进程验签。
- 预期协议结果：拒绝，`ABORTED`。不得接受“签名算法通过但 key ID 不受信任”的帧。
- Production Identity：否。Runtime 对生产开放：否。持久化副作用：否。重试：仅在使用未撤销的当前 `key_id` 签发新 Authority 后允许全新实例。
- 预期审计事件：`key_id` 未知或已撤销。

#### DT-25 启动器在各握手阶段退出

- 前置状态：覆盖 UNTRUSTED / HELLO 前、AUTHORITY 已交付、`ACK_SENT`、消费或准备中、ASSEMBLY_READY 已发送且 COMMIT 未发出、COMMIT 已发送但尚未被接收、COMMIT 已接收但验证未完成、以及 `PRODUCTION_ACTIVE` 之后。必须用第 16.4 节屏障按阶段分别构造。
- 动作：在每一阶段于屏障确认后杀死启动器，并以 `waitid` 确认退出后再释放子进程。禁止 sleep 或随机调度。本项是第 6.9、6.9.1 节与 XT-07、DT-06 的完整展开，必须按阶段分别出结果，不得写成统一的“一律失败”或“一律成功”。
- 预期协议结果：线性化点之前一律 `ABORTED`，包括 COMMIT 已排队但提交权尚未被干净释放的情形，以及最后一次成功 `poll` 之后、解锁之前的核心竞态。只有方案 B 线性化已经发生之后启动器再退出，才不撤销 `PRODUCTION_ACTIVE`。
- Production Identity / Runtime 对生产开放 / 持久化副作用：严格跟随线性化点。重试：未线性化时允许全新实例。
- 预期审计事件：按阶段记录“启动器在完成前退出”或成功提交。

#### DT-26 子进程在各握手阶段退出

- 前置状态：覆盖 HELLO 前、等待 AUTHORITY、已验证未消费、已消费未准备好、ASSEMBLY_READY 已发送、COMMIT 接收前、COMMIT 验证期间、PRODUCTION_ACTIVE 之后。
- 动作：在每一阶段杀死子进程。
- 预期协议结果：线性化点之前：无生产身份，启动器经子进程 `pidfd` 观察到退出后 `ABORTED`，不得留下可被他人继承的可用通道。线性化点之后：属于普通生产进程退出，持久化副作用按生产恢复处理。
- Production Identity：仅已线性化的那一阶段为“该进程曾经建立，现已随进程结束”。其余为否。Runtime 对生产开放：同上。持久化副作用：仅激活后已发生的生产操作。重试：线性化前允许全新实例；线性化后按生产重启策略。
- 预期审计事件：子进程在完成前退出，或生产进程退出。

---

### 16.4 确定性测试控制平面（仅测试夹具）

**第六轮修订说明（§16.4）：** 本款在第五轮控制平面上增加 B8a、B8b、B8c 与 B10，用于构造方案 B 核心竞态、线性化后观察窗口，以及被禁止的 pidfd 观察路径。本款是设计级测试要求，不是已经运行的测试，也不是对发布构建的实现授权。

禁止将 sleep、固定墙钟等待、随机调度、尽力交错或“尽可能让启动器先退出”作为时序构造手段。所有需要“一方先于另一方到达某一步”的用例，必须同时具备：

1. **独立的测试控制 IPC。** 测试监督者与启动器、子进程之间使用另外一对 `SOCK_SEQPACKET` 控制通道，不得占用生产协议 FD，不得把控制消息写进生产协议。
2. **显式屏障。** 进程到达指定点后，在控制通道发送 `CTRL_AT(stage)` 并阻塞，直到收到 `CTRL_GO(stage)`，或被监督者 `SIGSTOP`。监督者在释放下一屏障之前，必须已经观察到所需的进程状态。
3. **退出确认。** 凡要求“某进程已退出”的场景，监督者必须通过 `waitid` / `waitpid` 或该进程的 `pidfd` 确认退出之后，才释放对端。不得在杀死后立即假定调度已经完成退出。
4. **硬冻结。** 需要阻止 `recvmsg` 或验证函数前进时，允许使用 `SIGSTOP` / `SIGCONT`，或在测试夹具中于规定点阻塞在控制通道上。两种方式都应在用例中写明屏障名称。

锁定的屏障点：

| 屏障 | 含义 |
|---|---|
| B0 | 双方已进入 `UNTRUSTED`，生产通道已就绪 |
| B1 | HELLO 已发送并已被启动器验证 |
| B2 | AUTHORITY 已发送并已被子进程验证，子进程处于 `AUTHORITY_VERIFIED` |
| B3 | ACK 已发送，子进程处于 `ACK_SENT` |
| B4 | 子进程处于 `AUTHORITY_CONSUMED` |
| B5 | 子进程处于 `ASSEMBLY_PREPARED` |
| B6 | 子进程处于 `ASSEMBLY_READY_SENT`，启动器已验证 ASSEMBLY_READY，且尚未 `sendmsg(COMMIT)` |
| B7 | 启动器 `sendmsg(COMMIT)` 已成功返回；子进程尚未开始或尚未返回 `recvmsg(COMMIT)` |
| B8 | 子进程 `recvmsg(COMMIT)` 已返回，但发送者 / 帧验证（含第 5.4.1 节 `poll`）尚未完成 |
| B8a | 帧验证所需的最后一次 `poll` 已返回 0；`COMMIT_VERIFIED_READY` 尚未发送；Commit Authority 仍被启动器持有 |
| B8b | `COMMIT_VERIFIED_READY` 已发送并被启动器接收；启动器尚未解锁提交权 |
| B8c | 启动器已成功解锁（方案 B 线性化已发生）；子进程尚未完成本地 `PRODUCTION_ACTIVE` 观察 |
| B9 | 子进程已完成本地观察，处于 `PRODUCTION_ACTIVE` |
| B10 | 测试夹具即将或正在注入被禁止的 `waitid(P_PIDFD)` 或 `pidfd_send_signal(..., 0)` 路径 |

这些屏障只允许存在于测试夹具或显式以测试宏编译的构建中。发布构建、官方启动器与 `dist/official-start.js` 的发行产物必须不识别控制 FD，必须不实现这些阻塞点，也必须忽略任何试图启用它们的环境变量。若发布构建观察到控制夹具被启用，必须失败关闭，而不是进入可被应用利用的调试路径。

## 17. 明确排除项、未解决风险、与既有边界的兼容性

### 17.1 与既有已审查边界的兼容性

本设计不得削弱下列已审查边界，获批后的实现必须把它们列为非回归门禁：

- R5-A Store 使用 ECMAScript `#private`
- Engine 使用 `#trustedRuntime`
- 模块私有 WeakMap 绑定
- Root 不公开 Runtime Assembly Unwrapping
- Engine Direct 所有入口统一授权
- R1-03 Lazy Backfill / Scope Filter 精确隔离
- R5-B-R2 Mixed / Invalid Configuration 在所有 Store Factory、Constructor、SQL Client、Migration 和 CLI 副作用前拒绝
- 公开 Bootstrap 只能 attach-or-refuse，不能建立或消费生产身份，也不能完成最终提交
- 普通应用进程不得自行建立 Bootstrap Authority

公开 `createTrustedRuntime()`、`createCogniWeaveRuntime()`、`new InMemoryCogniWeaveEngine()`、`createAdapterBundle()` 在生产边界激活时继续拒绝。测试钩子继续非公开。不得借本设计引入第二套签发路径或放宽 typings / `package.exports` 门禁。

### 17.2 获批后的实现影响清单（本轮不修改）

受影响的源码模块（预期，待获批后才能改）：

- `src/auth/process-trust.ts`：身份升级不得再仅凭 `productionRequested`；增加消费标记、提交状态与实例检测，但仍不把 canary 当授权。生产身份只能在线性化点之后建立。
- `src/auth/production-bootstrap.ts`：公开 `bootstrapProductionTrustedRuntime()` 改为 attach-or-refuse。
- `src/cli.ts`：`runCogniWeaveCli()` 不得再在生产路径直接调用可首次装配的 bootstrap。
- `src/index.ts`：公开导出语义收紧；不得新增签发/解包 API。
- `src/runtime/bootstrap.ts`、`src/runtime/in-memory-engine.ts`、`src/adapters/factory.ts`、`src/adapters/postgres-client.ts`、`src/migration/*`：保持生产边界与 R5-B-R2 拒绝，不削弱；Migration、Store、SQL Client 副作用必须遵守第 6.10 节门禁。
- `bin/cogniweave.mjs`：改为进入官方启动顺序的薄包装。
- 新增（仅在获批后）：官方启动器程序（必须能调用 `clone3(CLONE_PIDFD)` 或满足前提的 `fork` + `pidfd_open`，以及 `SOCK_SEQPACKET` / `SCM_CREDENTIALS` / `SCM_RIGHTS`）、`dist/official-start.js` 的源、第 6 节握手与最终提交实现。若启动器以 Node.js 编写，需要原生辅助；不得把无 `pidfd` 的 `child_process.spawn` 当作派生原语。本轮不得创建这些程序。
- 本轮新增、同样仅在获批后才能实现的前置条件：RFC 8949 CDE 严格编解码与再编码全等校验、RFC 9052 `COSE_Sign1` / Ed25519、`CLOCK_BOOTTIME` 与 `boot_id` 有效性检查、`ACK_SENT` 独立状态、以及第 5.4.1 节统一的 `poll` / `ppoll` 观察、方案 B Commit Authority（进程共享健壮互斥量、`COMMIT_VERIFIED_READY`、原生 robust list 绑定）。这些都是实现任务，不是当前 HEAD 已具备的能力。
- `scripts/build-sdk.mjs`、`package.json` 的 `files` / 发布白名单：外部化 `dist/process-trust.js`，加入 `official-start.js`，继续禁止内部模块泄漏。
- 测试范围：现有 R5-A、R5-B-R1、R5-B-R2、package exports 与 typings 门禁测试需要非回归；新增第 16 节对抗测试，包括修订后的 XT-01 至 XT-08（含 XT-07-A～I）、DT-01 至 DT-26（含 DT-06-01～10 与 DT-06-A～J）与第 16.4 节测试控制平面。本轮不得添加或运行这些测试。发布构建不得包含可被应用启用的测试屏障。

公开 exports 的设计方向：继续导出 `bootstrapProductionTrustedRuntime` 名称，但语义变为 attach-or-refuse；继续导出 `runCogniWeaveCli`，但失去独立生产建立能力。不把 `official-start` 或 process-trust 内部消费接口做成普通应用的公开铸造 API。

### 17.3 与当前代码（实现 tip `42a387a`，工作区 HEAD `3951d1c`）的不兼容事项

工作区 HEAD `3951d1c6d4b9437d7ca802a4a56f5b027888d4a7` 只在实现 tip `42a387a02b6be81c9ccee863ec3df60184805a9d` 之上新增文档提交 `d7d9c33`（第三轮）、`e36d7aa`（第四轮）与 `3951d1c`（第五轮），不改变下列实现差距。当前运行时与本设计仍然不兼容；本轮不实现任何代码：

1. 公开 `bootstrapProductionTrustedRuntime()` 仍调用 `applyOfficialProductionTrustEstablishment()`，可仅凭冻结环境声明建立生产身份。这仍是获批后必须消除的核心不兼容项。
2. `COGNIWEAVE_BOOTSTRAP_AUTHORITY_ID` 只是非空字符串检查，可在 import 前伪造。
3. `bin/cogniweave.mjs` 直接调用 `runCogniWeaveCli()`；生产 `serve` 再调用公开 bootstrap。
4. `runCogniWeaveCli()` 是 SDK Root 公开导出，可作为库绕过官方 bin。
5. `scripts/build-sdk.mjs` 分别打包并内联 `process-trust`；`PUBLISHED_DIST_FILES` 不允许 `process-trust.js` / `official-start.js`。
6. `package.json` 的 `files` 与 `exports` 尚未包含外部化信任模块与官方启动入口；`exports["./cli-entry"]` 指向当前可直接调用公开 CLI 的 bin。
7. 仓库中不存在权限分离的官方启动器、Deployment Credential 协议、官方验证公钥与签名私钥安装约定、基于 `SOCK_SEQPACKET`、`SCM_CREDENTIALS`、两端 `pidfd` 与最终提交的双向握手、或完整启动实例 `S`。也不存在可被误称为已实现的 `SO_PEERCRED` 或 `SOCK_STREAM` 协议。
8. 身份升级发生在 assembly 成功之前；真实生产路径会在缺少官方 OpenBot Principal Provider 与持久 Delegation Store 时失败，但失败前已能凭环境声明锁定/升级生产边界。获批后不得再把环境请求当成建立条件，也不得在 COMMIT 被接受前升级生产身份。
9. 当前没有启动器在 `exec` 时剥离 `NODE_OPTIONS` / `--import` 的实现。
10. 当前没有第二实例 canary，也没有 CJS / Worker 生产身份的显式拒绝点（Worker / CJS 生产建立属于未设计能力，获批后必须显式拒绝）。

这些不兼容项证明：当前实现尚未关闭公开 bootstrap 仅凭冻结环境声明建立生产身份这一 P0，也尚未存在本轮描述的握手与最终提交协议。不得以尚未执行的实现或本地测试通过代替设计证明。不得把本文写成这些机制已经落地。

### 17.4 明确排除项

本设计不包含、也不授权：

- 合并 PR #2，更新 `main`，启动 CW-09-03
- 开始实现、修改 PR 代码、运行实现测试
- 生产数据迁移或切流
- 第二套 Agent Runtime、新的 Identity Provider、新的 Credential Vault
- 把平台 attestation（Kubernetes projected token、SPIFFE/SPIRE、云实例身份文档等）作为本轮主控或本轮实现。它们至多是未来互补控制，回答的是工作负载身份，不是进程内公开函数调用者
- 删除既有授权检查，放宽 Mixed Configuration，删除既有安全测试
- 用公开测试 hook 代替正式启动授权
- 宣称真实 PostgreSQL Binding Store、OpenBot Trusted Principal Provider、Durable Delegation Store 或独立 CI 已经验证
- 修改 OpenBot 或 Knowledge SDK 仓库
- 创建官方启动器、生产凭据或密钥，或实现 socketpair 协议
- 重开 ADR-BA-01 至 ADR-BA-08，包括 OS / 部署权限信任根、ESM-only、OpenBot 同协议、平台 Attestation

即使本设计获批并在后续实现中通过审查，也不自动批准 CW-09-01 + CW-09-02 整体验收、PR 合并或生产切流。任何 P0 未关闭，R5-B 仍为 NOT ACCEPTED。

### 17.5 未解决风险与必须诚实承认的限制

1. **Node 作为被 import 的库，不能鉴定公开函数的调用者，也不能保证自己在普通应用代码之前运行。** 本设计把首次装配移出公开 API 并要求进程由官方启动路径进入，从而把该限制变成可辩护的边界，而不是假装它已消失。
2. **SDK 不能完整防御信任根失陷**：启动器被拥有部署权限的主体替换、官方验证公钥或签名私钥被可写替换、Deployment Credential 泄漏给同时拥有启动权的一方、或同一 UID 把部署机密交给应用代码。必须依靠不可变镜像、文件完整性与强制权限分离。公开 API 在这些情况下仍然不得自行首次装配。
3. **控制 Supervisor 清单或能够 allowlist 恶意 `--import` 的人，已经位于部署控制面。** 启动器默认剥离 preload 可以阻止应用环境污染，但不能对抗 Supervisor 自己把恶意入口写进信任根。同一子进程内的恶意代码与官方启动路径具有相同的发送时凭据；该威胁靠 exec 边界清理，而不是靠 `SCM_CREDENTIALS` 区分“哪一段 JS 在发送”。
4. **同一主机上能进行内核级伪造 `SO_PEERCRED` 或 `SCM_CREDENTIALS` 的攻击者，超出本模型。** 伪造这些内核字段需要攻破内核或具备相应特权，属于信任根 / 内核失陷，不是普通应用攻击面。持有 `CAP_SYS_ADMIN` 并指定非自身凭据，或持有 `CAP_SETUID` / `CAP_SETGID` 使自己成为启动器 UID，同样超出普通应用攻击面。
5. **真实 OpenBot Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项。** 即使启动授权闭合，装配准备仍可能因这些依赖缺失而 fail-closed；这是正确行为，不是启动授权已经在当前 HEAD 生效的证明。
6. **方案 C（平台启动证明）保持“互补、非主控、未实现”。** 本轮不把它列为开放问题，而是明确推迟到独立设计。ADR-BA-07 保持有效。
7. **本协议要求启动器与官方子进程处于同一 PID 命名空间，并依赖 Linux 的 `SOCK_SEQPACKET`、`SCM_CREDENTIALS`、`pidfd` / `clone3` 与 `/proc` 启动实例字段。** 不提供这些原语、或需要跨 PID 命名空间派生官方子进程的平台，不得声称支持本设计下的生产身份建立，除非另行设计并通过评审。
8. **同一 UID 且应用可读 Deployment Credential 或签名私钥，是部署契约失败。** 此时基于 UID 的创建时 / 发送时检查失去区分力；库不能完整防御自导自演的“合法”封印。
9. **本协议不能证明启动器在线性化点之后仍然存活（事实 B）。** 方案 B 的解锁只证明事实 A 与事实 D（启动器在解锁时是活着的所有者）。残留的协调者侧观察不确定性是：启动器不能仅凭 `sendmsg` 成功、甚至不能仅凭自己已经解锁，就知道对端是否已经开放 Runtime。若启动器在解锁之前退出，子进程必须失败关闭，而不是激活。不得把事实 B 的不可证明写成核心竞态尚未关闭，也不得把该限制写成已经消失。处理原则见第 6.8、6.9、6.9.1 节。
10. **部分初始化若发生在违反第 6.10 节的实现缺陷中，设计无法事后收回已经写出的持久化状态。** 正确实现必须把这些副作用推迟到线性化点之后。若某依赖无法无副作用地准备，必须失败而不是模糊放行。该项是实现纪律，不是已关闭的运行时保证。
11. **官方启动器如何在用户态发出 `clone3`、`SOCK_SEQPACKET` 以及进程共享健壮互斥量，属于获批后的实现任务。** 若无已注册 robust list 的原生辅助，不得把协议降级为 poll+CAS 或方案 A。
12. **健壮 futex 的 residual。** 内核文档（robust-futex-ABI）警告：若用户态未按 ABI 维护 robust list，或互斥量映射在 `do_exit()` 前已被破坏/解除，内核可能无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。本协议以强制超时失败关闭覆盖该残余：超时后不得激活，不得无限等待。该残余不是把方案 A 重新定义为正式语义的理由，也不是“已经提供了比内核更强的保证”。在 list 完好的正常崩溃 / `SIGKILL` 路径上，内核会设置 `FUTEX_OWNER_DIED`，Child 必须按 `EOWNERDEAD` 失败关闭。
13. **方案 B 不声称存在一个由 Child 发起的、单一内核原子操作，能同时证明父进程此刻仍在执行并把 Child 本地状态字改为 `PRODUCTION_ACTIVE`。** 第 5.11 节已经否决了这一形态。正式保证是：`PRODUCTION_ACTIVE` 只能由活着的启动器通过干净解锁来线性化。Child 的本地记录发生在观察之后。

任何把上述限制写成“生产信任已经完全闭合于库内部”或“本协议已在当前 HEAD 验证”或“Bootstrap Authority 已经安全实现”的说明，都应在审查中被拒绝。

---

## 18. ADR 决策记录

ADR-BA-01 至 ADR-BA-08 均为已决定且保持有效。本轮不重新开放它们的架构决策。ADR-BA-09 至 ADR-BA-12 为第三轮或第四轮已决定的协议约束，本轮保持有效，不重新开放；其中 ADR-BA-10 的“唯一线性化点是进入 `PRODUCTION_ACTIVE`、ACK 不是激活许可”尤其不得被废止。ADR-BA-17 只规定该线性化点的实现原语，不把线性化点改到其它协议状态。ADR-BA-03 的机制措辞以 ADR-BA-09 及 ADR-BA-10～19 为准，避免把 `SO_PEERCRED` 再次写成启动器验证子进程的充分依据，也避免把 ACK 再次写成生产激活许可，并避免把已排队 COMMIT 或 poll+CAS 写成可在启动器退出后接受。ADR-BA-13 至 ADR-BA-16 予以保留；ADR-BA-13 的意图仍有效，其第五轮机制由 ADR-BA-17、ADR-BA-18 接替。本轮新增 ADR-BA-17、ADR-BA-18、ADR-BA-19。

### ADR-BA-01 公开首次装配从 Root 撤回，公开函数如保留则仅为 attach-or-refuse

- 状态：已决定，保持有效。
- 决策：从公开 SDK Root 撤回首次 Production Runtime 装配能力。保留 `bootstrapProductionTrustedRuntime()` 这个已导出名称，以避免无关系的表面重构妨碍审查，但其语义必须改为非提升的 attach-or-refuse：只能附着到已由官方启动路径完成线性化的 Runtime，否则拒绝。它不得建立、消费或提升生产身份，也不得发起或完成握手，不得发送或等待 COMMIT。
- 理由：更早一稿“公开函数负责消费已安装 Authority”会使普通模块抢先消费。结构性修复是让消费、准备与最终提交发生在普通模块之前，并且不把该能力交给公开 API。
- 后果：现有把该函数当作“零参即可建立生产身份”的调用都将在获批后的实现中失败，除非进程已经由官方启动路径完成线性化。这是有意的。

### ADR-BA-02 信任根是 OS / 部署权限，而不是官方 CLI

- 状态：已决定，保持有效。
- 决策：Trusted Deployment Control Principal 是授权根。官方启动器因其安装权限、Supervisor 入口位置、以及独占的 Deployment Credential 与签名私钥而成为唯一铸造程序。官方 CLI / `bin/cogniweave.mjs` 不是信任根。权限分离强制执行。同一 UID 可读凭据是错误配置。
- 理由：若把“可信启动器”只写成主体而不说明它为什么可信，就会把“执行官方程序”误当成授权。
- 后果：生产部署必须提供 Supervisor 清单、写保护启动器、写保护官方验证公钥、受保护的签名私钥与不可被应用读取的凭据。缺少这些时，官方路径 fail-closed，生产身份不得建立。本轮不重开该决策。

### ADR-BA-03 交付与防伪采用权限分离下的匿名通道加启动实例绑定

- 状态：已决定，保持有效。机制细节由 ADR-BA-09 及 ADR-BA-10～16 锁定。
- 决策：默认采用父进程官方启动器 + 继承的匿名 `socketpair`。Authority 绑定第 8 节定义的启动实例，不以 PID 作为安全身份。以仅启动器持有的签名私钥对帧封印，官方路径用已安装的验证公钥验签。不采用“同进程 preload 只要自称先于用户模块执行”作为可独立成立的信任根，因为普通库调用与 argv 不能不可伪造地证明这一点。
- 理由：普通应用能够自建 FD 并 exec 官方 bin；因此“存在 inherited FD”不是授权。必须把通道、发送方进程实例与部署权限绑在一起。
- 后果：实现依赖 Linux 发送时凭据、`pidfd` 与 `/proc` 启动实例区分；若在不提供这些原语的平台部署，必须有同等 OS 级发送方与实例绑定，否则该平台不得声称支持生产建立。传输形态由 ADR-BA-11 从 `SOCK_STREAM` 更正为 `SOCK_SEQPACKET`，这是机制补全，不是重开本 ADR 的架构选择。

### ADR-BA-04 外部化 Canonical Process Trust Module

- 状态：已决定，保持有效。
- 决策：发布 `dist/process-trust.js`，双 bundle 与官方启动入口均以 `./process-trust.js` 导入。esbuild 必须 external，构建门禁必须断言未被内联。`Symbol.for` canary 只用于检测第二实例并 fail-closed。
- 理由：当前分别打包已经复制进程信任状态；只写“共享同一模块”而无构建保证，不能通过唯一进程信任状态这一架构 P0。
- 后果：发布布局与 `scripts/build-sdk.mjs` 必须在获批后修改；在此之前不得声称双 bundle 状态唯一。

### ADR-BA-05 OpenBot 必须遵循同一协议或 exec 官方启动器

- 状态：已决定，保持有效。本轮不重开。
- 决策：未来 OpenBot 集成必须实现同一受控启动协议，或 exec 官方受控启动器。无环境变量特权，无调用方声明式例外。本轮不实现 OpenBot 侧代码。
- 理由：嵌入式宿主若可凭 env 或自声明建立生产身份，将直接重新打开公开装配 P0。
- 后果：OpenBot 生产接入被明确推迟到它具备该协议之后；这不是本轮缺口的借口，而是接口约束。同一协议现包含最终提交。

### ADR-BA-06 生产身份建立的支持范围是 ESM-only；CJS / Worker / 子进程显式拒绝

- 状态：已决定，保持有效。本轮不重开。
- 决策：当前不支持通过 CJS `require`、Worker Thread 或自动继承的 Child Process 建立正式生产身份。这些路径必须显式 fail-closed。子进程要成为生产实例，必须由 Supervisor 重新铸造并走官方启动顺序；本设计默认不启用该扩展。不得继承已消费的主实例 Authority。
- 理由：未设计的能力若只写“暂不讨论”，会在实现中被隐式放开。
- 后果：需要这些形态的产品需求必须单独评审。

### ADR-BA-07 平台 Attestation 不作为本轮主控

- 状态：已决定（推迟，而不是开放问题），保持有效。本轮不重开。
- 决策：方案 C 保持互补、非主控、未实现。本轮不实施平台 attestation，也不把它作为建立生产身份的充分或必要条件。
- 理由：平台证明回答工作负载身份，不回答进程内公开函数调用者；且接近重建 IdP，超出本任务范围。
- 后果：本设计不依赖 K8s/云身份来关闭本 P0。

### ADR-BA-08 恶意 preload 由启动器在 exec 边界剥离

- 状态：已决定（P1），保持有效。
- 决策：官方启动器在启动降权 Node 进程时固定 argv，并剥离 `NODE_OPTIONS`、`NODE_PATH`、`--import`、`--require`、`--loader`、`--experimental-loader`，除非部署契约显式 allowlist 并单独评审。
- 理由：否则普通环境污染可以在官方启动路径之前劫持 FD。同进程 preload 与目标子进程具有相同的发送时凭据，不能靠 `SCM_CREDENTIALS` 单独关闭。
- 后果：依赖自定义 loader 的生产部署必须通过 Supervisor 显式批准，从而进入部署控制面。

### ADR-BA-09 双向握手以发送时 `SCM_CREDENTIALS` 与 `pidfd` 鉴定发送方，不以 `SO_PEERCRED` 鉴定继承 FD 的子进程

- 状态：已决定（第三轮新增；第四轮保持方向并补齐约束；第五轮继续保持，不开放 ADR-BA-01 至 ADR-BA-08）。
- 决策：
  1. `SO_PEERCRED`、`SCM_CREDENTIALS`、`pidfd`、`boot_id` + `starttime` 不可相互替代。
  2. `SO_PEERCRED` 记录的是 `connect` / `socketpair` 创建时的对端凭据；对 `socketpair()` 而言，派生与 exec 之后它不更新为子进程当前身份，也不更新为启动器的新进程实例。启动器不得用它证明现在使用该继承 FD 的是本次目标子进程。子进程只许把它用作“该对由预期启动器 UID 在创建时建立”的次要检查，且不得单独作为接受 AUTHORITY 或 COMMIT 的充分条件，也不得把 `SCM_CREDENTIALS.pid == SO_PEERCRED.pid` 当成原始启动器实例证明。
  3. 证明“谁发送了当前这一帧”的机制是启用 `SO_PASSCRED` 后、由内核在发送时附着的 `SCM_CREDENTIALS`。默认字段是发送进程的 **real** UID/GID，不是 effective UID/GID。
  4. 启动器必须通过 `clone3(CLONE_PIDFD)`（或满足第 5.8 节前提的 fallback）获得子进程 `pidfd`，并用该句柄把 `SCM_CREDENTIALS.pid` 绑定到本次进程实例，再核对强制的 `boot_id` 与 `child_starttime`。子进程必须通过随 AUTHORITY 传递的启动器 `pidfd` 与强制的 `launcher_starttime` 绑定启动器实例。PID 只是辅助提示。
  5. `S` 必须分别包含并核验两端进程实例字段以及启动器端 inode 与子进程端 inode；任何一方都不得假设两端是同一 endpoint。
  6. 子进程用官方只读验证公钥按 `key_id` 验证签名；子进程不得持有铸造密钥。签名成功不是存活证明。
  7. 协议通道锁定为 `AF_UNIX` `SOCK_SEQPACKET`；不得用普通 pipe 或 `SOCK_STREAM` 代替。消息边界见 ADR-BA-11。
  8. 验证失败、FD 转交、重放、PID 重用、inode 角色混淆、COMMIT 非法、或启动器在线性化点前退出且 COMMIT 未被接受，一律 fail-closed。ACK 不是终点；最终提交见 ADR-BA-10。
- 理由：第二轮评审证明，若把 `SO_PEERCRED` 写成启动器验证子进程的充分依据，则启动器核验的是 FD 创建者而不是消息发送者。第三轮关闭了该方向，但未强制启动器实例字段，也未完成消息边界与最终提交。
- 后果：获批后的实现必须按第 5–8 节与第 16 节测试设计落地。本 ADR 本身不是实现，也不是验证通过。

### ADR-BA-10 最终提交协议：ACK 不是激活许可，线性化点是 COMMIT 被接受并原子切换到 PRODUCTION_ACTIVE

- 状态：第四轮新增并已决定；第五轮与第六轮均保持本 ADR 的核心决策：ACK 不是激活许可；唯一线性化点是进入 `PRODUCTION_ACTIVE`。不重新开放，也不删除下列既有决策条目。第六轮关系说明：第 5 项中“原子切换”的**实现方式**由 ADR-BA-17 规定为启动器对 Commit Authority 的成功解锁，而不是 Child 在最后一次成功 `poll` 之后的本地原子存储。COMMIT 发送者存活的意图由 ADR-BA-13 保留，机制由 ADR-BA-17 接替。`ACK_SENT` 由 ADR-BA-15 单独补齐。
- 决策：
  1. 协议状态必须区分 `UNTRUSTED`、`HELLO_VERIFIED`、`AUTHORITY_ISSUED`、`AUTHORITY_VERIFIED`、`AUTHORITY_CONSUMED`、`ASSEMBLY_PREPARED`、`ASSEMBLY_READY_SENT`、`COMMIT_VERIFIED`、`PRODUCTION_ACTIVE`、`ABORTED`。
  2. 不得合并 Authority 验证与消费、Runtime Assembly 准备、最终提交与生产激活这三个语义阶段。
  3. 线上线序为 HELLO → AUTHORITY → ACK →（本地消费与装配准备）→ ASSEMBLY_READY → COMMIT → PRODUCTION_ACTIVE。
  4. ACK 只证明 AUTHORITY 已验证。ASSEMBLY_READY 只有在第 6.7.1 节全部证明义务满足后才能发送。“已构造 Runtime 对象”不是生产激活。
  5. 只有子进程完成 COMMIT 验证并原子切换到 PRODUCTION_ACTIVE 的时刻，才是最终提交的线性化点。在此之前不得建立 Production Identity，不得对生产开放 Runtime，不得产生第 6.10 节必须推迟的副作用。
  6. 必须区分“COMMIT 已被接受”与“启动器在此后仍然存活”。不得把 `SCM_CREDENTIALS`、`SO_PEERCRED`、EOF、`poll` 或一次性存活检查写成未来持续存活保证。
- 理由：第三轮在 ACK 之后关闭通道并允许子进程继续消费与装配，无法证明启动器在该窗口内仍然是原来的有效实例，也不能阻止“验证已过但启动器已死”的生产激活。
- 后果：获批后的实现必须按第 6 节状态机与第 16.3 节矩阵落地。本 ADR 不是实现授权。

### ADR-BA-11 协议传输锁定为 AF_UNIX SOCK_SEQPACKET，不可用则 fail-closed

- 状态：第四轮新增并已决定；本轮保持，不重新开放。
- 决策：`socketpair(AF_UNIX, SOCK_SEQPACKET, 0, sv)` 是本协议的唯一传输。必须执行第 5.9 节的消息边界、`MAX_FRAME`、`MSG_TRUNC`、`MSG_CTRUNC`、控制消息白名单、重放与失败语义。`SOCK_SEQPACKET` 不可用时 fail-closed。不得静默回退到 `SOCK_STREAM`、pipe 或 `SOCK_DGRAM`。本轮不提供 `SOCK_STREAM` 帧重组规范。
- 理由：`SOCK_STREAM` 不保留应用层消息边界，控制消息与逻辑帧可能错位，也无法保证 COMMIT 作为完整消息原子入队。
- 后果：获批后的启动器与官方启动路径必须能使用 `SOCK_SEQPACKET`。若运行时缺少该能力，必须拒绝生产建立。这是实现任务，不是本轮降低该约束的理由。

### ADR-BA-12 子进程 pidfd 主路径为 clone3(CLONE_PIDFD)，fallback 必须满足回收前提，否则 fail-closed

- 状态：第四轮新增并已决定；本轮保持，不重新开放。
- 决策：启动器必须以 `clone3(CLONE_PIDFD)` 原子获得子进程 `pidfd`。仅当该调用不可用，并且 `SIGCHLD` 不是 `SIG_IGN`、未设置 `SA_NOCLDWAIT`、没有其他线程或组件能在 `pidfd_open` 成功前 reap、且启动器在阻塞 `SIGCHLD` 的窗口内立即 `pidfd_open` 时，才允许 `fork` + `pidfd_open`。`pidfd` 获取失败或前提不满足，一律 fail-closed，不得降级为仅 PID 检查。不得在未满足内核前提时声称 PID 与 `pidfd` 已可靠绑定。
- 理由：`fork` 与 `pidfd_open` 之间存在子进程被回收、PID 被重用的窗口；`SIG_IGN` 与 `SA_NOCLDWAIT` 会放大该窗口。
- 后果：最低内核要求为 Linux 5.3，见第 5.7 节。官方启动器必须具备发出这些系统调用的能力；缺少原生辅助不得降低协议。

---

### ADR-BA-13 COMMIT 接收与验证期间启动器必须仍然存活（Route A）

- 状态：第五轮新增，予以**保留**，不得删除。第五轮独立复审未批准。第六轮关系说明：本 ADR 的**意图**（不得在启动器退出后接受 COMMIT，包括排队 COMMIT；线性化前退出必须失败关闭；线性化后退出不撤销）仍然有效，并构成第 1.8.1 节既定 fail-closed 要求的一部分。本 ADR 第 2、6、7 项中把该意图实现为“接收与验证期间的 pidfd 存活证明 + Child 原子切换”的**机制**已被第六轮 P0-01 判定为不足，由 ADR-BA-17 接替；pidfd 观察接口由 ADR-BA-18 统一。不开放 ADR-BA-01 至 ADR-BA-12。本 ADR 不修改 ADR-BA-10 的唯一线性化点决策。
- 决策：
  1. 子进程收到 COMMIT 时，必须验证该次 `recvmsg` 的发送时 `SCM_CREDENTIALS`，并确认发送者是先前已经验证过的启动器实例。
  2. 必须在 COMMIT 接收时以及随后的验证过程中，证明已持有的启动器 `pidfd` 仍然指向存活的原启动器实例，并与已绑定的 PID 提示、`starttime`、`boot_id`、UID/GID、socket endpoint inode、`nonce`、`authority_id` 和启动实例 `S` 一致。
  3. 若启动器已退出、`pidfd` 已失效、进程实例信息不一致、凭据缺失，或验证结果存在歧义，必须拒绝 COMMIT 并进入 `ABORTED`。
  4. 不得使用缓存 PID、历史 `starttime`、已退出进程的退出状态或普通日志，替代 COMMIT 接收时的有效进程身份验证。
  5. 不得将“启动器曾经发送过 COMMIT”解释为“子进程可以在启动器退出后继续接受 COMMIT”，包括接受已排队但在接收或验证时发送者已经退出的 COMMIT。
  6. 时序规则：启动器在 COMMIT 被接收并验证之前退出，失败关闭，不得进入 `PRODUCTION_ACTIVE`。启动器在验证过程中退出并导致无法完成有效性验证，失败关闭。子进程完成 COMMIT 验证并原子切换到 `PRODUCTION_ACTIVE` 之后，启动器再退出，不撤销已经激活的 Runtime。
  7. 线性化点仍然是 ADR-BA-10 规定的时刻：子进程成功验证 COMMIT 并原子切换到 `PRODUCTION_ACTIVE`。
- 理由：发送时 `SCM_CREDENTIALS` 只证明发送时刻的身份。第四轮留下的“队列中 COMMIT 可在启动器退出后被接受”窗口，使子进程无法在接受时证明发送者仍然是存活的原实例。
- 后果：获批后的实现必须按第 6.7.2、6.8、6.9、6.9.1 节落地，并按 DT-06 / XT-07 做确定性测试。本 ADR 不是实现授权。

### ADR-BA-14 签名与绑定使用 RFC 8949 CDE 与 RFC 9052 COSE_Sign1 / Ed25519

- 状态：本轮新增，已决定待第五轮独立复审确认。不开放既有 ADR。不改变 Deployment Credential、签名私钥与验证公钥的职责隔离。
- 决策：第 6.12 节锁定的编码与签名方案是本协议唯一可接受的规范字节编码。`hello_binding`、`consumption_binding`、`assembly_prepare_binding`、`assembly_ready_binding` 必须对指定字段集的 CDE 字节做 SHA-256。验证方必须再编码并要求字节全等，必须拒绝缺失、重复、未知字段以及非 NFC、非最短整数、不定长或其它非 CDE 输入。`key_id` 为公钥 SHA-256 的 32 字节 bstr，按字节全等核验。
- 理由：未指明标准与版本的“canonical JSON”或“deterministic serialization”不能保证唯一签名输入，也无法审查等价编码攻击。
- 后果：获批后必须实现严格编解码与 COSE_Sign1，不得在发布路径上接受宽松 JSON。本 ADR 不是实现授权。

### ADR-BA-15 状态机必须独立区分 ACK_SENT 与 Authority 消费

- 状态：本轮新增，已决定待第五轮独立复审确认。不修改 ADR-BA-10 的线性化点，只补齐其状态列举中未单独写出的 `ACK_SENT`。
- 决策：协议状态必须把 `AUTHORITY_VERIFIED`、`ACK_SENT`、`AUTHORITY_CONSUMED` 作为三个连续但不可合并的语义状态。ACK 只证明 AUTHORITY 已验证。发送 ACK 不得被写成已经消费、已经准备或已经激活。第 6.2 节对各状态的进入条件、允许与禁止操作、成功与失败转换以及进程退出处理具有约束力。
- 理由：第四轮把“发送 ACK 并完成本地消费”写成单步转换，造成 ACK 与消费的时序歧义。
- 后果：获批后的实现与测试必须能单独断言 `ACK_SENT`。本 ADR 不是实现授权。

### ADR-BA-16 时效字段使用同一 boot_id 下的 CLOCK_BOOTTIME

- 状态：本轮新增，已决定待第五轮独立复审确认。不开放既有 ADR。
- 决策：`issued_at_boottime_ns` 与 `expires_at_boottime_ns` 以 Linux `CLOCK_BOOTTIME` 纳秒为唯一有效性时钟，并必须与 `boot_id` 一同绑定。该时钟在同一启动内跨进程可比较的语义必须被明确使用，不得比较不同 `boot_id` 或不同时钟源的值。墙钟只可用于审计。窗口长度不得超过 30 秒。时钟读取失败、回拨、过期、休眠导致超时、`boot_id` 变化或无法可靠验证时，一律失败关闭。检查点见第 6.13 节。
- 理由：未定义的 `issued_at` / `expires_at` 会在墙钟回拨、跳变或跨启动后失去可判定性；不同进程的未经说明的 monotonic 值不可比。
- 后果：获批后的实现必须读取 `CLOCK_BOOTTIME` 与 `boot_id`，不得把墙钟不等式当作接受条件。本 ADR 不是实现授权。

---


### ADR-BA-17 方案 B：PRODUCTION_ACTIVE 由启动器对进程共享健壮提交权互斥量的成功解锁线性化

- 状态：第六轮新增，已决定待第六轮独立复审确认。不删除 ADR-BA-01 至 ADR-BA-16。本 ADR 接替 ADR-BA-13 的机制部分，落实其意图；并澄清 ADR-BA-10 第 5 项的实现方式。
- 与既有 ADR 的关系：ADR-BA-10 仍是唯一线性化点定义（进入 `PRODUCTION_ACTIVE`）。ADR-BA-13 仍记录不得在启动器退出后接受 COMMIT 的意图。本 ADR 说明：方案 A（把保证边界改写成“只保证最后一次成功 poll”）不能满足该意图，被判定不适用；`pidfd poll` + Child 本地 CAS 不是跨进程原子操作，不得作为线性化机制。
- 决策：
  1. 正式协议语义采用方案 B，不采用方案 A。
  2. 启动器在准备阶段创建 Commit Authority Object（`memfd` 上的 `PTHREAD_PROCESS_SHARED` + `PTHREAD_MUTEX_ROBUST` 互斥量），立即加锁以保留提交权，并将其 inode 纳入 `S`。该对象随 AUTHORITY 的 `SCM_RIGHTS` 与启动器 `pidfd` 一并传递。
  3. 唯一线性化点是：启动器在已发送合法 COMMIT、并已验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的所有者成功解锁该互斥量。已经退出的进程不能执行该解锁；持有期间死亡由内核设置 `FUTEX_OWNER_DIED`，Child 得到 `EOWNERDEAD` 或超时，必须失败关闭，禁止 `pthread_mutex_consistent` 后当作成功提交。
  4. Child 的本地 `PRODUCTION_ACTIVE` 记录与 Runtime 开放，只允许发生在干净加锁（返回 0）并核对 `commit_word` 之后。它们是观察与副作用门禁，不是第二个线性化点，也不是“本地存储时启动器仍存活”的证明。
  5. 排队 COMMIT 帧、一次或两次成功的 `poll`、签名验证通过，都不是充分的线性化。
  6. 等待必须有超时；歧义必须失败关闭；不得无限等待或泄露映射 / FD。
- 理由：第 5.11 节对候选原语的否决与采纳；POSIX / 内核健壮 futex 文档给出了“干净解锁”与“持有期间死亡”可区分的语义，这是文件锁、套接字队列和 poll+CAS 所不具备的。
- 后果：获批后的实现必须提供原生 robust mutex 能力，必须按第 6.7.3、6.8、6.9、6.9.1 节与 DT-06 / XT-07 落地。本 ADR 不是实现授权。

### ADR-BA-18 统一 pidfd 存活性观察：Child 检查启动器时只允许 poll / ppoll

- 状态：第六轮新增，已决定待第六轮独立复审确认。不删除既有 ADR。本 ADR 约束 ADR-BA-13 意图在观察接口上的落实方式，并修正第五轮把多种接口列为可互换证明的错误。
- 与既有 ADR 的关系：不改变 ADR-BA-09（发送时 `SCM_CREDENTIALS` + pidfd 绑定实例）、ADR-BA-12（子进程 pidfd 的 clone3 主路径）。本 ADR 只统一“如何观察一个已持有的 pidfd 是否仍指向尚未退出的任务”。
- 决策：
  1. Child 为 Production Authority 或 fail-closed 决策检查启动器 `pidfd` 时，强制且仅允许使用 `poll` 或 `ppoll`（或事件映射完全等价的 epoll）。事件与失败处理锁定为第 5.4.1 节表。
  2. 必须区分 Running（返回 0）、zombie（`POLLIN`）与 already-reaped（`POLLHUP`）。后两者在线性化前一律失败关闭。`POLLERR`、无效 FD、系统调用失败与歧义一律失败关闭。
  3. 不得将 `waitid(P_PIDFD, …)` 作为 Child 等待其父进程启动器的通用存活性检测替代方案。该路径必须禁止。`waitid(P_PIDFD)` 的适用对象是调用者的子进程（`wait(2)`、`pidfd_open(2)`）；启动器对其子进程的 wait/reap，以及测试监督者确认退出，仍可使用该接口。
  4. 不得将 `pidfd_send_signal(pidfd, 0, …)` 作为启动器仍在主动执行的充分证明，也不得作为 Production Authority 依据。signal 0 成功可与 zombie 并存（`kill(2)`）；`pidfd_send_signal(2)` 的 `ESRCH` 以已 reap 为条件。若保留该接口，只可用于标注清楚的诊断，禁止用其结果决定激活。
  5. 任何一次 `poll` 成功只提供命题 L-verify，不得与本地存储合称跨进程原子操作，不得单独把状态推进到 `PRODUCTION_ACTIVE`。
- 理由：第五轮可互换列表与手册语义不符；P0-02 要求统一观察。
- 后果：获批后的实现与 DT-06-B～F 必须按第 5.4.1 节落地。本 ADR 不是实现授权。

### ADR-BA-19 AUTHORITY 固定顺序传递 pidfd 与 Commit Authority memfd，并新增 COMMIT_VERIFIED_READY

- 状态：第六轮新增，已决定待第六轮独立复审确认。本 ADR 是 ADR-BA-17 的配套消息与 FD 约定，不削弱 ADR-BA-11 的 `SOCK_SEQPACKET` 锁定，不削弱 ADR-BA-14 的 CDE / COSE 锁定。
- 与既有 ADR 的关系：第五轮规定 AUTHORITY 恰好传递一个启动器 `pidfd`。本 ADR 把该约束更新为恰好按固定顺序传递两个 FD，并新增键 30、31 与 `COMMIT_VERIFIED_READY` 消息。这是为方案 B 交付提交权对象所必需的修订，不是对传输或签名标准的放松。
- 决策：
  1. AUTHORITY 的 `SCM_RIGHTS` 必须恰好携带：先是启动器 `pidfd`，然后是 Commit Authority `memfd`。其它线上帧不得传递 FD。
  2. `commit_auth_memfd_inode` 是 `S` 的强制字段，并以 CBOR 键 30 出现在 AUTHORITY、COMMIT 与 `COMMIT_VERIFIED_READY`。
  3. Child 在 `COMMIT_VERIFIED` 之后发送恰好一次 `COMMIT_VERIFIED_READY`；启动器必须验证该帧后才允许解锁。该消息本身不是线性化点。
- 理由：提交权对象必须与启动实例绑定并经已认证通道交付；解锁必须发生在帧验证之后，以避免“先线性化、后发现签名失败”的分裂状态。
- 后果：获批后的实现必须按第 6.3、6.7.3、6.12 节落地。本 ADR 不是实现授权。

## 19. 本文不声称的事项

- 不声称当前 HEAD 已关闭公开 bootstrap 的 P0，或已实现本握手、最终提交协议、方案 B 提交权、统一 pidfd 观察、规范编码或确定性测试夹具。
- 不声称第一轮至第五轮设计已经获批，不声称第五轮的部分通过项构成整体设计批准，也不声称本文通过作者自检即构成实现授权。本文不得被标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。
- 不声称 `SCM_CREDENTIALS`、EOF、`poll`、`waitid`、`pidfd_send_signal(..., 0)` 或一次性存活检查能保证对端在未来持续存活，或能与本地存储组成跨进程原子操作。
- 不声称 COMMIT 帧被接受或 Child 完成本地记录，等于启动器在那条本地指令上仍然存活。方案 B 只证明启动器在解锁提交权时是活着的所有者（事实 D），并由此建立事实 A。
- 不声称存在一个由 Child 发起的单一内核系统调用，能同时证明父进程此刻仍在执行并把 Child 本地状态改为 `PRODUCTION_ACTIVE`。
- 不声称健壮 futex 在 robust list 被破坏时仍能无不超时地通知等待者。该残余以超时失败关闭覆盖，见第 17.5 节第 12 项。
- 不声称设计级测试矩阵已经运行，或 DT-06 / XT-07 已经在当前仓库中以确定性方式执行。
- 不声称平台 Attestation、真实 OpenBot Principal Provider 或持久 Delegation Store 已经作为本轮主控或已经验证。
- 不声称 Bootstrap Authority 已经在运行时代码中实现，或 CW-09-01 / CW-09-02 已经整体验收。

## 20. 设计结论

正式生产启动权的权威主体是 Trusted Deployment Control Principal，其权限通过 Supervisor 与权限分离的官方启动器落实。官方 CLI 不是信任根。环境声明必须保持为声明。正式生产身份只能在已验证、已绑定启动实例、一次性消费的 Bootstrap Authority 之后，由官方启动路径完成 Runtime Assembly 准备，并在方案 B 的唯一线性化点上建立：活着的启动器成功解锁 Commit Authority，协议进入 `PRODUCTION_ACTIVE`。

协议传输锁定为 `SOCK_SEQPACKET`。子进程 `pidfd` 主路径锁定为 `clone3(CLONE_PIDFD)`。`SCM_CREDENTIALS` 默认携带 real UID/GID。ACK 不是终点，也不是消费或激活。`ACK_SENT` 与 Authority 消费必须区分。最终提交的唯一线性化点仍是进入 `PRODUCTION_ACTIVE`（ADR-BA-10）；其实现方式是方案 B 的提交权解锁（ADR-BA-17），而不是 `pidfd poll` 加 Child 本地原子存储。Child 检查启动器 `pidfd` 时只允许 `poll` / `ppoll`（ADR-BA-18）。启动器在该线性化之前退出，不得进入 `PRODUCTION_ACTIVE`，包括排队 COMMIT 与“最后一次成功 poll 之后、解锁之前”的核心窗口。COMMIT 被接受不等于启动器此后仍然存活。签名与绑定锁定为 RFC 8949 §4.2.1 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519。时效字段锁定为同一 `boot_id` 下的 `CLOCK_BOOTTIME`。方案 A 被判定不适用，不得作为正式语义。

公开 `bootstrapProductionTrustedRuntime()` 不得再建立、消费或提升生产身份；如保留，仅为 attach-or-refuse。`runCogniWeaveCli()` 不得独立建立生产运行时。双 bundle 必须共享唯一的已发布物理模块 `dist/process-trust.js`。重复 SDK 副本、CJS、Worker 与子进程的生产建立必须 fail-closed。Store `#private`、Engine `#trustedRuntime`、模块私有 WeakMap、Root 不公开 Runtime Assembly Unwrapping、Engine Direct 统一授权、Lazy Backfill / Scope Filter 精确隔离、以及 R5-B-R2 Mixed/Invalid 在副作用前拒绝，全部保持有效。

本轮指定的第六轮 P0-01 与 P0-02 已在本文中给出可审查的设计关闭方案：方案 B 作为正式语义，统一 pidfd 观察，并承认第 17.5 节第 12、13 项残余。仍存在的第 17.5 节其它残余属于已承认的模型限制或获批后实现前置条件。这不是实现，不是验收，也不是把残余“定义掉”。

本文件是第六轮设计评审稿。它不是实现，不是验收，不是已经实现或已经验证。设计尚未获批，尚未授权实现。第五轮独立审查结论为 NOT APPROVED；本轮文档提交不等于实现授权。

**最终状态：SIXTH-ROUND DESIGN REVISION SUBMITTED — PENDING INDEPENDENT REVIEW。**

设计审查未通过前，不得开始实现。独立设计复审明确 APPROVED 之前，不得开始实现，不得修改 PR 代码，不得合并 PR #2，不得验收 CW-09-01 + CW-09-02，不得开始 CW-09-03，不得进行生产迁移或切流。不得将本文标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。

## 21. 与第五轮文档的逐项差异说明

对照文件：`docs/cw-09-02-r5-b-r1-r4-bootstrap-authority.md`（提交 `3951d1c`，SHA-256 `2c75d56370d36ce67d921e6e56b537050353522f4f111b7c3f1e7387d274d40d`）。该文件本轮未修改。

| 项 | 第五轮 | 第六轮 |
|---|---|---|
| 文档状态行 | DESIGN REVISION SUBMITTED — PENDING INDEPENDENT REVIEW（第五轮） | SIXTH-ROUND DESIGN REVISION SUBMITTED — PENDING INDEPENDENT REVIEW。明确第五轮为 NOT APPROVED，本文不是批准或实现授权 |
| 方案选择 | 未区分方案 A / 方案 B；以 Route A + 两次 pidfd 检查 + Child 本地原子切换为机制 | 明确判定方案 A 不适用；采纳方案 B 为正式语义。见 §1.8、§5.11、ADR-BA-17 |
| P0-01 核心窗口 | 试图用“第二次检查紧挨本地切换”缩短窗口 | 承认 poll 与本地存储不是跨进程原子操作；线性化改为启动器成功解锁健壮提交权互斥量。见 §6.7.3、§6.8 |
| P0-02 观察接口 | 将 `poll` / `ppoll`、`waitid(P_PIDFD)`、`pidfd_send_signal(..., 0)` 列为可互换存活证明 | Child 检查启动器时只允许 `poll` / `ppoll`；给出事件表；禁止将后两者作为 Production Authority 依据。见 §5.4.1、ADR-BA-18 |
| 线性化点定义 | ADR-BA-10 保持；实现为 Child 验证后本地原子切换 | ADR-BA-10 的唯一线性化点保持为进入 `PRODUCTION_ACTIVE`；实现改为启动器解锁。Child 本地记录是观察，不是第二线性化点。见 §6.8、ADR-BA-17 |
| 状态机 `COMMIT_VERIFIED` | 不可停留，立即本地切换 | 可作有限停留：发送 `COMMIT_VERIFIED_READY` 并等待提交权释放；仍不可对生产开放。见 §6.2 |
| 协议线序 | ASSEMBLY_READY → COMMIT → 本地切换到 PRODUCTION_ACTIVE | 增加 `COMMIT_VERIFIED_READY` 与提交权解锁步骤。见 §6、§6.7.3.3 时序图 |
| AUTHORITY FD | 恰好一个启动器 `pidfd` | 恰好两个 FD：启动器 `pidfd` + Commit Authority `memfd`。见 ADR-BA-19、§6.7.3.1 |
| `S` / CBOR 键 | 键 1–29 | 新增键 30 `commit_auth_memfd_inode`、键 31 `commit_verified_binding` 与消息类型 `COMMIT_VERIFIED_READY`。见 §6.12、§8.1 |
| §5.11 | 无 | 新增候选原语分析与否决/采纳表 |
| §6.7.3 | 无 | 新增提交权对象、时序图、故障矩阵、消息定义 |
| §6.9 / §6.9.1 | 以“验证完成并本地切换前退出则失败关闭”为轴，未单独列出解锁前核心竞态 | 增加解锁前核心竞态行，以及“已解锁但尚未本地观察”行 |
| DT-06 / XT-07 / §16.4 | 十个 DT-06 场景与 XT-07 总项；屏障 B0–B9 | 保留 01–10，新增 DT-06-A～J、XT-07-A～I；新增屏障 B8a/B8b/B8c/B10 |
| ADR | ADR-BA-01～16；ADR-BA-13 记录 Route A 机制 | 保留 01–16；新增 ADR-BA-17、18、19，并给 ADR-BA-10、13 增加关系说明而不删除原文决策条目 |
| §17.5 | 第 9 项把 Route A 写成已关闭排队窗口 | 修订第 9 项；新增第 12 项（robust list residual）与第 13 项（不存在 Child 侧单一内核原子绑定） |
| 未采纳的做法 | — | 不把缩短窗口、额外 poll 或措辞修改当作安全保证；不降低 fail-closed 语义以通过审查；不修改运行时、不提交、不推送、不合并 |

其它章节（威胁模型资产、信任根、SO_PEERCRED / SCM_CREDENTIALS 分工、clone3 主路径、SOCK_SEQPACKET、CDE / COSE、ACK_SENT、CLOCK_BOOTTIME、副作用门禁、既有非回归门禁、ADR-BA-01～12 / 14～16 的核心决策）保持锁定，仅在与方案 B 或统一观察语义冲突的措辞上作了一致性修订。

