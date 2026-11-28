# CW-09-02-R5-B-R1-R6 Bootstrap Authority 源码缺口闭合与实现就绪设计（第七轮）

状态：SEVENTH-ROUND SOURCE-CODE GAP CLOSURE DESIGN SUBMITTED — PENDING INDEPENDENT REVIEW

本文是实现就绪设计，不是抽象威胁模型重写，**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。不得将第六轮或更早轮次的部分通过项、文档提交或作者自检描述为整体设计已获批准或已授权实现。独立审查明确批准本文件，并且另行给出明确的实现授权之前，不得修改运行时源码、不得新增原生代码、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建提交或推送、不得合并 PR #2、不得开始 CW-09-03。完成本文档不等于实现或 CI 验收。

撰写时间：2026-11-29 00:21 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新核对，不以记忆代替核查。

工作区 HEAD：`eb82ed8139d570cdc2e48dfa23faf05d7397b1e3`（`cw-09-02-trusted-actor-binding`，与 origin 快进同步）。运行时/实现 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`。该 tip 之后直至 `eb82ed8` 的提交（`d7d9c33`、`e36d7aa`、`3951d1c`、`eb82ed8`）均为文档-only 威胁模型文件，**不得被当作已经实现 Authority 验证、方案 B 提交权或 Canonical Process Trust Module 外部化**。PR #2 仍为 OPEN、未合并；基分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857`；`origin/main` 为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。本轮不创建提交、不推送、不合并、不改 main。

前序威胁模型（本轮不修改、不覆盖、不降低其锁定约束）：

- `docs/cw-09-02-r5-b-r1-r5-bootstrap-authority.md`（第六轮评审稿；提交 `eb82ed8139d570cdc2e48dfa23faf05d7397b1e3`；SHA-256 `40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`，3015 行，370466 字节）。本轮撰写前已重新散列，哈希未变。
- 更早的 r1-r4 文件保持原位。未跟踪的本地残留 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 本轮不上传、不删改，也不当作有效设计的一部分。

本文件可以独立阅读，但不重开已锁定的 ADR-BA-01～19，不改写第六轮已锁定的协议约束。凡涉及跨进程提交、线性化点、`pidfd` 观察、传输、签名、Canonical Process Trust Module、公开 API 语义与 ESM-only 生产建立范围，以第六轮文档及 ADR-BA-01～19 为准；本文把这些约束**映射到当前源码位置、必要源码变更、新模块/原生组件、公开 API 与包导出变更、确定性对抗测试，以及部署/运维前提**。不得把 mocks、接口存在、文件/内存 Store，或本地状态标志当作生产授权。

方案 B 仍是选定的跨进程提交机制。唯一线性化点仍是：启动器在已经发送合法 COMMIT、并且已经接收并验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的所有者，对进程共享健壮提交权互斥量执行成功解锁。Child 随后的加锁与 `commit_word` 观察**不是**第二个线性化点，也不证明启动器仍然存活。Child 对启动器 `pidfd` 的 Production Authority 检查仍只允许 `poll` / `ppoll`（ADR-BA-18）。不得声称 JavaScript 原子操作、Promise、进程内 mutex 或 `pidfd poll` 等价于该跨进程同步原语。

---

## 0. 基线、范围与阅读说明

### 0.1 已核对的实现树

本轮阅读并引用的实现均位于 HEAD `eb82ed8` 所包含的运行时 tip `42a387a` 源码，而不是文档提交中的目标描述。主要被核对象：

| 路径 | 与本轮的关系 |
|---|---|
| `src/auth/process-trust.ts` | 冻结环境声明、`applyOfficialProductionTrustEstablishment()`、进程信任快照 |
| `src/auth/production-bootstrap.ts` | 公开 `bootstrapProductionTrustedRuntime()`、官方装配、OpenBot 硬失败路径 |
| `src/auth/trusted-runtime.ts` | `createTrustedRuntime()`、`issueProductionRuntimePermit()`、`createSealedProductionRuntime()`、装配解包助手 |
| `src/index.ts` | 公开 SDK 导出面 |
| `src/cli.ts`、`bin/cogniweave.mjs` | CLI / bin 生产入口 |
| `package.json`、`scripts/build-sdk.mjs` | 发布 `files` / `exports`、esbuild 双 bundle、`PUBLISHED_DIST_FILES` |
| `src/runtime/bootstrap.ts`、`src/runtime/in-memory-engine.ts`、`src/adapters/factory.ts` | 生产边界拒绝与 same-bundle 门闩 |
| `src/adapters/postgres-client.ts`、`src/migration/local-to-postgres.ts`、各 Store 构造器 | 副作用门禁是否覆盖全部入口 |
| `src/auth/principal.ts`、`src/auth/delegation.ts`、`src/auth/canonical-scope.ts`、`src/rest/node-server.ts`、`src/errors.ts` | OpenBot 身份边界与 503 |
| `src/auth/r5-a-r1-package-exports.test.ts` 及 R5-B 测试 | 当前导出门禁与“环境即可建立身份”的既有断言 |
| `dist/*` | 当前已发布布局（无 `process-trust.js`、无 `official-start.js`、无原生模块） |

当前树中**不存在**启动器程序、N-API / 原生辅助、`PTHREAD_PROCESS_SHARED` 互斥量、`COMMIT_VERIFIED_READY` 实现、`dist/process-trust.js`、或 `dist/official-start.js`。不存在 `binding.gyp`、`*.node` 或 `native/` 实现目录。

### 0.2 本轮只做与明确不做

只做：撰写本实现就绪设计，并把一份字节级相同的审计副本放到 `/workspace/cogniweave-audit/`。

明确不做：修改任何运行时源码或测试；新增原生代码；修改 `package.json`、exports 或构建脚本；运行生产迁移或改动生产部署配置；创建 git 提交、分支、推送或合并；开始实现或开始 CW-09-03；宣称实现或 CI 验收。

### 0.3 与第六轮文档的分工

第六轮给出威胁模型、协议状态机、方案 B 语义、ADR-BA-01～19 与设计级测试标识（含 DT-06-A～J、XT-07-A～I）。本轮不重写那些章节，而是回答：在 `42a387a` 的具体函数与发布布局上，要闭合哪些源码缺口，才能在**另行授权之后**实现该设计。若本文件与第六轮锁定语义冲突，以第六轮与 ADR 为准，并应在独立审查中指出冲突。

---

## 1. 当前源码发现（Current-source findings）

本节所有结论均对应已阅读的文件与函数。不得把注释中的意图写成已经实现的保证。

### 1.1 P0-01：环境变量仍是被接受的生产身份建立路径

当前被接受的生产信任路径确实是：

`bootstrapProductionTrustedRuntime()`（`src/auth/production-bootstrap.ts` 第 431–544 行）
→ `applyOfficialProductionTrustEstablishment()`（`src/auth/process-trust.ts` 第 356–381 行）
→ `productionTrustEstablished = true`（同函数第 373–379 行）

具体机制：

1. `PROCESS_TRUST_MODE_ENV` 为 `"COGNIWEAVE_RUNTIME_MODE"`（`process-trust.ts` 第 32 行）。`captureEnvironmentClaim()`（第 154–178 行）在 `trimEnv(env[PROCESS_TRUST_MODE_ENV]) === "production"` 时把 `productionRequested` 设为 `true`。`COGNIWEAVE_BOOTSTRAP_AUTHORITY_ID` 只被读成可空字符串 `authorityId`，不做签名验证、不绑定启动实例、不消费 Authority。
2. `frozenEnvironmentClaim` 在模块求值时捕获（第 237 行）。模块求值时的初始快照是 `mode: "non_production"`、`productionTrustEstablished: false`、`establishment: "unestablished"`（第 239–244 行）。文件头部注释（第 3–28 行）已经承认环境变量不是不可伪造的生产身份根，但同一模块仍然把“官方零参装配路径把冻结声明升级为生产身份”写成自己能提供的保证。
3. `applyOfficialProductionTrustEstablishment()` 在非 mixed、且 `productionRequested` 或 `simulated` 为真时，把 `mode` 写成 `"production"`，并把 `productionTrustEstablished` 写成 `true`、`establishment` 写成 `"established"`。它不重读 `process.env`，也不验证任何启动器签发的 Authority。同文件第 350–354 行声称它“不是公开 SDK 导出”，但这只是 TypeScript 模块边界；`bootstrapProductionTrustedRuntime()` 是公开导出，并且无条件调用它。
4. 公开 `bootstrapProductionTrustedRuntime()` 在拒绝调用方参数（`rejectCallerInput`，第 143–150、434 行）之后，第一件实质性工作就是调用该升级函数（第 436–444 行）。随后才检查 `authorityId` 是否非空、引擎环境是否为 `service` / `cloud`，再创建 Store 与服务。也就是说：**身份升级发生在 Authority 验证之前，而且当前树根本没有 Authority 验证。** 非空的 `COGNIWEAVE_BOOTSTRAP_AUTHORITY_ID` 只是否定缺失的字符串检查（第 458–460 行，失败原因 `missing_bootstrap_authority`）。
5. `isProductionTrustBoundaryActive()`（第 272–277 行）在 `productionTrustEstablished`、`mode === "production"`，或 `productionRequested && !mixedConfiguration` 时为真。因此，只要在 SDK 模块求值前设置 `COGNIWEAVE_RUNTIME_MODE=production`，公开工厂与普通 Engine 构造就会被拒绝——这一侧的“边界激活”是声明驱动的。问题在于：同一声明随后就能通过公开 bootstrap 把边界升级成 `productionTrustEstablished === true` 的生产身份。

**结论：** `COGNIWEAVE_RUNTIME_MODE=production` 在当前树中不只是配置输入；它是公开生产身份建立路径的充分条件之一（再加上非空 authority 字符串和 `service`/`cloud` 环境声明）。这与本轮必须达到的目标直接冲突，也与已锁定的 ADR-BA-01、ADR-BA-02 冲突。该行为不得作为可接受的生产信任路径保留。

### 1.2 副作用发生在身份升级之后、装配成功之前

`bootstrapProductionTrustedRuntime()` 在真实生产（`trust.simulated === false`）路径上的顺序是：

1. `applyOfficialProductionTrustEstablishment()` 已把进程标为生产身份；
2. `resolveProductionEngineConfig()`（第 268–318 行）在 `metadataBackend === "postgres"` 时调用 `createPgSqlClient({ connectionString: postgresUrl })`（第 313 行），即**已经连接数据库**；
3. `createOfficialProductionStores()`（第 259–266 行）调用 `createOfficialProductionAdapterBundle()`，创建 Canonical Store 等；
4. 然后才调用 `createRealProductionPrincipalProvider()`（第 330–335、472–474 行）与 `createRealProductionDelegationStore()`（第 337–342、475–477 行），二者当前对真实生产**无条件** `fail("required_service_missing", ...)`。

因此，在 OpenBot 官方服务仍为硬失败的今天，一条“看起来像生产”的环境声明就可以：先建立生产身份，再连接 Postgres、创建 Store，最后因 Provider 缺失而抛出 `ProductionBootstrapError`。`fail()`（第 130–141 行）对 `required_service_missing` 会调用 `markOfficialProductionTrustFailedClosed()`；但若身份已经 `mode === "production"` 且 `productionTrustEstablished === true`，`markOfficialProductionTrustFailedClosed()`（第 388–399 行）会**保持** `productionTrustEstablished` 与 `configurationState: "production"`，并把 `establishment` 留在 `"established"`。这避免了静默降级到可注入的非生产（这一意图应保留），但同时也把一次**失败的、未经 Authority 验证的升级**留成“已建立的生产身份”。获批后的实现必须把身份建立推迟到方案 B 线性化点之后，并把 Store / SQL Client / Migration / journal recovery 的创建推迟到同一门禁之后。

公开 `createPgSqlClient()`（`src/adapters/postgres-client.ts` 第 35–38 行）与 `migrateLocalCanonicalToPostgres()`（`src/migration/local-to-postgres.ts` 第 67–70 行）目前只调用 `assertNotMixedOrInvalidProcessConfiguration()`，**并不**在 `isProductionTrustBoundaryActive()` 时拒绝。与之对照，`createAdapterBundle()`（`src/adapters/factory.ts` 第 95–99 行）和 `createCogniWeaveRuntime()`（`src/runtime/bootstrap.ts` 第 30–48 行）会在边界激活且非官方门闩时拒绝。副作用门禁不完整，是变更矩阵必须覆盖的缺口。

`resolveCogniWeavePostgresUrl()`（`postgres-client.ts` 第 126–141 行）在每次调用时重读传入的 `env`（默认 `process.env`），不使用封印密钥；它是公开导出。实现不得把它升级成生产连接授权，也不得让普通调用用事后写入的环境变量绕过封印配置。生产连接字符串只能来自 Canonical Process Trust Module 在官方启动路径中封印、且仅在线性化之后交给官方 Store 工厂的密钥。

### 1.3 公开 SDK API 与普通 CLI 调用仍能发起首次建立

`src/index.ts` 第 479–488 行公开导出：

- `bootstrapProductionTrustedRuntime`
- `getEngineProductionAssemblyAudit`
- `getProductionAssemblyAudit`
- `getSealedProcessTrustMode`
- `isProductionProcess`
- `listFailedProductionBootstrapAudits`
- `submitProductionAssemblyAudit`

其中 `bootstrapProductionTrustedRuntime` 在当前 typings（`dist/index.d.ts` 约第 3535 行）声明为 `(...forbidden: unknown[]) => Promise<ProductionBootstrapResult>`，语义是零参即可尝试建立生产 Runtime，而不是 attach-or-refuse。`createTrustedRuntime`（`src/index.ts` 第 471–477 行；实现于 `trusted-runtime.ts` 第 132–168 行）在边界激活时拒绝，本身不能建立生产身份；这是应保留的。但公开 bootstrap 仍然是铸造入口。

`bin/cogniweave.mjs` 在确认 `dist/cli.js` 存在后，直接 `const { runCogniWeaveCli } = await import(cliEntry)`，再 `await runCogniWeaveCli()`（第 14–16 行）。它不检查启动器通道、不接收 Authority、不进入官方启动顺序。

`runCogniWeaveCli()`（`src/cli.ts` 第 805 行起）在 mixed/invalid 时拒绝（第 865–872 行）。若 `isProductionTrustBoundaryActive()`（第 874 行）：

- 拒绝 CLI 对环境的覆盖（第 876–884 行）；
- 非 `serve` 命令一律拒绝（第 885–892 行），以避免交出 Canonical Store 引用；
- **对 `serve` 直接 `await bootstrapProductionTrustedRuntime()`**（第 893 行），成功则 listen。

因此，`COGNIWEAVE_RUNTIME_MODE=production` 加上其它冻结声明后，执行 `bin/cogniweave.mjs serve` 或在普通应用里调用公开 `runCogniWeaveCli(["serve"])`，与调用公开 `bootstrapProductionTrustedRuntime()` 是同一条建立路径。`runCogniWeaveCli` 也从 `src/index.ts` 第 549–558 行公开导出。这与已锁定的入口权限表（第六轮 §12.1：官方 bin 与 `runCogniWeaveCli()` 不得独立建立生产身份）不兼容。

`src/cli.ts` 在作为主模块时还会自行调用 `runCogniWeaveCli()`（第 1073–1078 行）。当前构建把整个 `src/cli.ts` 打进 `dist/cli.js`，该行为在打包后的 CLI 入口同样存在。

### 1.4 P0-03：双 bundle 各自内联进程信任状态

`scripts/build-sdk.mjs` 第 18–23 行将 `src/index.ts` 与 `src/cli.ts` **分别** `esbuild.build({ bundle: true, format: "esm", platform: "node" })`（第 93–111 行），没有把任何模块标为 `external`。`PUBLISHED_DIST_FILES`（第 31–39 行）仅为：

`index.js`、`index.d.ts`、`models.js`、`models.d.ts`、`contracts.js`、`contracts.d.ts`、`cli.js`。

`assertSafePublishedLayout()`（第 67–91 行）禁止出现该集合之外的任何 `dist/` 文件，因此今天**不能**发布 `dist/process-trust.js` 或 `dist/official-start.js`。`package.json` 的 `files`（第 8–21 行）与 `exports`（第 26–43 行）同样没有这些文件。`exports` 仅有 `"."`、`"./models"`、`"./contracts"`、`"./cli-entry"`（指向 `bin/cogniweave.mjs`）。`sideEffects` 为 `false`（第 23 行）：若未来把 `process-trust.js` 做成可被 tree-shake 的无副作用模块，打包器可能去掉其模块求值，破坏进程级单例与冻结声明捕获。

`src/auth/r5-a-r1-package-exports.test.ts` 第 25–33 行把同一 `PUBLISHED_DIST_FILES` 列表固化为测试期望；第 11–21 行把 `@cogniweave/sdk/auth/process-trust` 列为禁止说明符。这些门禁在获批后的实现中必须被同步修改，而不能只改构建脚本。

独立打包的后果不只是“两份快照”这一个模块变量。下列 **same-bundle 私有状态** 今天都会被分别内联进 `dist/index.js` 与 `dist/cli.js`，同一进程同时加载两者时互不可见：

| 状态 | 位置 | 后果 |
|---|---|---|
| `snapshot` / `frozenEnvironmentClaim` / `sealedSecrets` | `process-trust.ts` 第 237–244 行 | 两份冻结声明与两份身份 |
| `officialProductionBundleGate` | `factory.ts` 第 26、57–61、97 行 | 一份打开的官方门闩不能授权另一 bundle 的工厂 |
| `productionConstructionGate` | `in-memory-engine.ts` 第 703、737–741、772 行 | 同上，Engine 构造门闩分裂 |
| `sealedAssemblies`、`engineRuntimeHandles`、`productionIssuancePermits`、`productionRuntimeSlot`、`issuedProductionHandles` | `trusted-runtime.ts` 第 25–26、253–255 行 | 一份 bundle 封印的生产句柄在另一份中不可验证 |
| `blessedPrincipalProviders` 等 WeakSet、审计 WeakMap | `production-bootstrap.ts` 第 88–95 行 | 装配守卫与审计查找分裂 |

不得假设“两份独立打包的同一 TypeScript 源共享一个单例”。ESM 模块身份是解析后的绝对 URL；内联后它们是两个不同模块实例。这是 P0-03 必须在构建与运行时同时闭合的缺口。ADR-BA-04 已经要求发布并外部化 Canonical Process Trust Module；仅外部化 `process-trust.ts` 而不把生产槽位、permit 与封印装配表放入同一（或同样不被内联的）进程级模块，仍不能保证“一个进程一份 Authority 状态”。

此外：Worker Threads、子进程与第二份安装路径上的 SDK 副本，天然不共享上述模块状态。当前代码没有 canary，没有对 CJS / Worker / 子进程的显式生产建立拒绝。包是 `"type": "module"`，`exports` 无 `require` 条件，但这不是安全边界。

### 1.5 P0-02：方案 B 在当前树中完全不存在

在 `42a387a` 的 TypeScript / 发布产物中，不存在：

- Trusted Launcher 与官方 Child 角色的程序分界；
- `memfd_create`、`mmap(MAP_SHARED)`、`PTHREAD_PROCESS_SHARED`、`PTHREAD_MUTEX_ROBUST`、`set_robust_list`；
- `COMMIT_VERIFIED_READY`、`commit_word`、`commit_auth_memfd_inode`；
- `clone3(CLONE_PIDFD)`、`SOCK_SEQPACKET`、`SCM_CREDENTIALS` / `SCM_RIGHTS` 握手；
- 任何 N-API 或原生辅助。

当前“权威”标识只是环境字符串。任何把现有 `authorityId`、JS 原子、`Promise`、模块私有 mutex 或未来的纯 JS `pidfd poll` 写成方案 B 等价物的实现，都应在审查中被拒绝。纯 Node.js/TypeScript **不能**维护 robust list（`set_robust_list(2)`；见 Linux `Documentation/locking/robust-futex-ABI.rst` 与 `pthread_mutexattr_setrobust(3)`）。这与已锁定的 `clone3` / `SEQPACKET` / `SCM_CREDENTIALS` 同属必须原生提供的能力。

### 1.6 OpenBot 集成在真实生产路径上是硬编码失败，且不得被不安全默认值填上

`createRealProductionPrincipalProvider()` 与 `createRealProductionDelegationStore()` 是 `production-bootstrap.ts` 中的**模块内私有函数**（第 330–342 行），不是公开导出。它们在被调用时立即 `fail("required_service_missing", "Real production bootstrap requires an official OpenBot Trusted Principal Provider, which is not configured")`（以及对应的 durable Delegation Store 文案）。这是明确的集成阻塞点，不是可被调用方注入或内存默认实现替换的扩展钩子。

公开导出中已经存在、且**不得**被提升为生产官方服务的测试/本地双：

- `createDenyByDefaultPrincipalProvider()`（`src/auth/principal.ts` 第 53–64 行；`src/index.ts` 第 437 行导出）。文件头注释写明“CogniWeave does not implement an IdP and does not mint principals”。
- `createMemoryDelegationAuthorizationStore()`（`src/auth/delegation.ts` 第 101–127 行；`src/index.ts` 第 445–449 行导出）。
- `createTrustedRuntime()` 允许调用方传入 `principalProvider` / `bindingQuery` / `delegationStore`，但只用于非生产装配；生产边界下该函数已拒绝。

生产请求缺少 Principal / Binding 的 HTTP 语义已经存在，且应保持：`authorizeDeclaredScope` / `authorizeCanonicalResource`（`src/auth/canonical-scope.ts`，例如第 344、353、440、478 行）在缺失或不可用时返回 503，不回退到 `ctx.bindings`；`delegatedActorFor` 不是证据（`src/auth/authorize.ts` 第 160 行注释）。`src/rest/node-server.ts` 把 `PrincipalUnavailableError` 与相关 decision 映射为 503（约第 164–169、283、307、465、481、509 行）。本轮不得把这些失败改成 200/401 的“本地默认身份”。

### 1.7 公开导出与 typings 门禁：名称不是安全边界

`scripts/build-sdk.mjs` 第 149–168 行与 `r5-a-r1-package-exports.test.ts` 第 930–972 行禁止 typings / 包根导出下列名称（摘录）：

`resolveTrustedRuntimeAssembly`、`SealedTrustedRuntimeAssembly`、`bindEngineTrustedRuntime`、`resolveEngineTrustedRuntime`、`createSealedProductionRuntime`、`issueProductionRuntimePermit`、`createProductionEngine`、`createOfficialProductionAdapterBundle`、`runWithSimulatedProductionProcess`、`installSimulatedProcessTrustForTests`、`clearSimulatedProductionRuntimeSlot`、`applyOfficialProductionTrustEstablishment`、`markOfficialProductionTrustFailedClosed`、`isProductionTrustBoundaryActive`、`isMixedOrInvalidProcessConfiguration`、`assertNotMixedOrInvalidProcessConfiguration`。

这些名称今天确实未出现在 `src/index.ts` 的导出列表中。但这不是安全边界：同一源码在仓库内可直接 import；打包后它们被内联进 `dist/index.js` / `dist/cli.js`，只是未在 ESM 导出表上给出名字。任何替代的 Authority 消费原语，若被公开导出或可通过公开函数到达，同样不可接受。函数名叫 “official” 或 TypeScript `private` / 非导出，都不能代替启动器签发并经方案 B 线性化的 Authority。

公开 typings 目前**确实导出** `bootstrapProductionTrustedRuntime`、`isProductionProcess`、`getSealedProcessTrustMode`、`createTrustedRuntime`、`runCogniWeaveCli`、`createPgSqlClient`、`migrateLocalCanonicalToPostgres`、`createAdapterBundle`、`InMemoryCogniWeaveEngine`。获批后必须逐项收紧语义，而不是只改注释。

### 1.8 应予保留、不得在本轮设计中削弱的现有防护

下列行为是已经落地的边界，实现就绪设计要求**保持或加强**，不得为了接通 OpenBot 或方便 CLI 而放松：

- 冻结环境声明后的 `process.env` 变更不能改写已捕获的 claim（`getProcessTrustSnapshot()` 第 252–254 行，不重读环境）。
- 公开 `createTrustedRuntime()` / `createCogniWeaveRuntime()` / 普通 `createAdapterBundle()` / 普通 `new InMemoryCogniWeaveEngine()` 在边界激活时拒绝成为生产授权证明。
- mixed/invalid 是独立拒绝态，不得回退为普通非生产（`assertNotMixedOrInvalidProcessConfiguration()`，以及多数 Store 构造器中的调用）。
- 生产请求不得honored `REQUEST_SECURITY_OVERRIDE_KEYS`（`trusted-runtime.ts` 第 72–82、236–251 行）。
- `submitProductionAssemblyAudit()` 恒返回 `false` 且不绑定装配（`production-bootstrap.ts` 第 579–581 行）。
- 审计记录禁止出现密钥材料（`assertNoSecretMaterial`）。
- 真实生产拒绝 memory / placeholder Canonical Store（`resolveProductionEngineConfig()` 第 283–288 行）。
- 测试钩子 `installSimulatedProcessTrustForTests()` / `runWithSimulatedProductionProcess()` 拒绝覆盖真实生产，且要求求值时已有测试夹具标记；它们不是公开导出。

这些防护不能替代 Authority 验证。它们只说明：在身份根被纠正之后，既有的装配守卫与非生产拒绝仍应继续生效。

### 1.9 发现摘要（映射到本轮 P0）

| P0 | 当前源码事实 | 必须闭合为 |
|---|---|---|
| P0-01 | 公开 bootstrap 调用 `applyOfficialProductionTrustEstablishment()`，凭冻结的 `COGNIWEAVE_RUNTIME_MODE=production` 把 `productionTrustEstablished` 置真；CLI `serve` 与 bin 走同一路径；失败后身份仍可保持“已建立”；Store/SQL 可在失败前发生 | 环境只是配置；生产身份只在方案 B 线性化之后由官方启动路径建立；公开 API / 普通 CLI 不得创建或消费 Production Authority；失败不得静默降级为非生产，也不得把未线性化的进程写成已建立 |
| P0-02 | 无原生提交权、无启动器、无握手 | 按方案 B 实现原生边界；JS 不得模拟健壮进程共享互斥量 |
| P0-03 | `dist/index.js` 与 `dist/cli.js` 独立内联信任与生产槽位 | 发布并外部化 Canonical Process Trust Module，并保证所有进程级 Authority 状态对两个入口是同一份；不能共享时 fail-closed |

---

## 2. 目标架构（Target architecture）

### 2.1 角色与信任根

保持 ADR-BA-02：授权根是 OS / 部署权限下的 Trusted Deployment Control Principal，而不是官方 CLI，也不是公开 SDK 函数。目标运行形态：

1. **Deployment Supervisor**（部署控制面）：持有 Deployment Credential 与启动器签名私钥的访问权，按受保护清单启动官方启动器。Supervisor 若不兼为启动器，则不直接消费 Authority，不直接装配，不直接解锁提交权。
2. **Trusted Launcher**（官方启动器，新的原生程序，见第 4 节）：在创建通道之前记录自身启动实例 `S`，创建 `AF_UNIX SOCK_SEQPACKET socketpair`，创建 Commit Authority `memfd` 并在专用所有者线程上初始化并加锁进程共享健壮互斥量，以 `clone3(CLONE_PIDFD)` 派生 Child（fallback 仅在第六轮 §5.8 前提全部满足时允许），在 exec 前完成 Child 降权，向官方启动入口 exec，签发并交付 AUTHORITY（`SCM_RIGHTS` 固定顺序：启动器 `pidfd`，然后是 Commit Authority `memfd`），验证 HELLO / ACK / ASSEMBLY_READY / `COMMIT_VERIFIED_READY`，在全部验证成功后于**同一所有者线程**写入 `commit_word = RELEASED` 并成功 `pthread_mutex_unlock`。启动器不在应用模块空间里消费 Authority，不把自身变成生产 Runtime。
3. **Official Child / official-start**（新的官方启动路径，`src/official-start.ts` → `dist/official-start.js`）：降权后的唯一首次消费点。完成第 6 节握手，在方案 B 观察成功后才允许 Canonical Process Trust Module 把进程记为生产身份，然后才创建官方 Store / 服务并（若部署要求）listen。它不是普通应用的公开铸造 API。
4. **公开 SDK Root 与 `runCogniWeaveCli()`**：只能查询或附着到**已经**线性化的生产 Runtime；否则拒绝。不得签发、不得消费、不得解锁、不得把环境声明升级为身份。
5. **OpenBot 集成宿主**：必须遵循同一协议，或 `exec` 官方启动器（ADR-BA-05）。不得自建身份提供者例外，不得用环境变量特权或调用方注入的生产服务代替官方 Provider / Delegation Store。

### 2.2 环境变量的新地位

环境变量只是配置输入与冻结声明（Process Environment Claim），用于选择引擎环境、后端名称、以及“本进程是否**请求**生产边界”。它们永远不建立 Production Identity。

- `COGNIWEAVE_RUNTIME_MODE=production` 只使 `productionRequested === true`，从而让 `isProductionTrustBoundaryActive()` 为真：公开非官方工厂、普通 Engine 构造、普通 CLI 非官方路径必须拒绝。它**不得**使 `applyOfficialProductionTrustEstablishment()` 或任何后继函数把 `productionTrustEstablished` 置真。
- 若生产被请求但官方启动路径尚未完成方案 B 线性化与本地观察，`mode` 必须保持非 `"production"`（或保持 `unestablished` / `failed_closed` 的明确拒绝态），`productionTrustEstablished` 必须为 `false`，`configurationState` 不得变成 `"production"`。公开 API 仍须拒绝把该进程当作普通非生产（禁止静默降级，禁止接受调用方注入的生产授权服务）。
- `COGNIWEAVE_BOOTSTRAP_AUTHORITY_ID` 若仍作为配置键保留，只能用于审计对照或与已验证 Authority 的 `authority_id` 一致性检查，不得作为建立条件。缺少启动器交付的已验证 Authority 时，必须失败关闭，而不是检查字符串是否非空。

### 2.3 生产身份何时才能建立

Production Identity 只能在下列全部成立之后，由 Canonical Process Trust Module 的**非公开**接口写入：

1. 本进程是官方启动路径中的 Child（或与其同一进程级状态的后续模块），而不是普通 `node app.js` 或普通 CLI 调用；
2. 已验证并一次性消费由受信任部署启动器签发的、绑定本启动实例 `S` 的 Authority；
3. Runtime Assembly 已按第六轮 §6.7.1 / §6.10 准备（无必须推迟的持久化副作用，或副作用被明确允许的无害准备），并已发送 ASSEMBLY_READY；
4. COMMIT 帧验证已通过，且对启动器 `pidfd` 的观察按 ADR-BA-18 只使用 `poll` / `ppoll`，进入 `COMMIT_VERIFIED`；
5. 已发送并仅发送一次 `COMMIT_VERIFIED_READY`；
6. **方案 B 线性化已发生**：启动器作为仍活着的所有者成功解锁；
7. Child 以 `pthread_mutex_lock` / `pthread_mutex_clocklock` 返回 0（不是 `EOWNERDEAD` 或 `ENOTRECOVERABLE`）取得观察，并核对 `commit_word == RELEASED` 且摘要与已验证 COMMIT 一致。

第 6、7 两步中，只有第 6 步是唯一线性化点。第 7 步是观察与身份/副作用门禁。任何在第 6 步之前的失败都必须 fail-closed：不建立生产身份，不对生产开放 Runtime，不创建或连接 Store，不运行 migration，不恢复 journal，不暴露生产 Runtime。失败不得把进程改写成普通非生产后再接受注入。

### 2.4 公开 `bootstrapProductionTrustedRuntime()` 的目标语义

按照已锁定的 ADR-BA-01，**保留该导出名称**，以避免无关系的表面重构妨碍审查，但其语义必须改为非提升的 **attach-or-refuse**：

- 若 Canonical Process Trust Module 显示本进程已经由官方启动路径完成线性化，并且已经存在可验证的生产 Runtime 槽位，则返回对该已有 `ProductionBootstrapResult` / 句柄的附着（不得再创建第二套 Store，不得再连接一次数据库，不得再 listen 第二个生产端口，除非官方路径明确把“尚未 listen 的已激活 Runtime”交给附着方去 listen，且该许可本身不是身份建立）。
- 否则一律拒绝，推荐失败原因保持或细化为 `public_api_not_production_authority`（可增加更精确的附属原因，如 `authority_not_consumed`、`production_identity_not_linearized`，但不得引入“请改用环境变量重试”的成功路径）。
- 它不得调用任何能把 `productionTrustEstablished` 置真的函数，不得消费 Authority，不得发起或完成握手，不得发送或等待 COMMIT，不得操作提交权互斥量。

本轮不选择“从公开导出面删除该函数”。删除会与 ADR-BA-01 的名称保留决策冲突，也会让既有调用在类型面上消失，却不一定关闭隐蔽的内部铸造路径。安全闭合靠语义而不是改名。

`runCogniWeaveCli()` 同样保留名称，但失去独立生产建立能力：在 `productionRequested` 或边界激活且尚未线性化时，包括 `serve` 在内的命令必须拒绝；只有官方启动路径已经线性化后，才允许附着式 serve（若官方路径尚未 listen）。`bin/cogniweave.mjs` 改为进入官方启动顺序的薄包装：若缺少启动器交付的协议通道 / Authority，必须拒绝，而不是直接 `runCogniWeaveCli()`。

### 2.5 一个进程、一份 Authority 状态

目标保证：同一安装路径上，`dist/index.js`、`dist/cli.js`、`dist/official-start.js` 观察到的生产身份、消费标记、提交状态、生产 Runtime 槽位与官方门闩是**同一份进程级状态**。实现手段见第 3、4 节：以发布的 `dist/process-trust.js` 为 Canonical Process Trust Module（ADR-BA-04），并把它扩展为所有进程级 Authority 状态的唯一持有者；esbuild 必须 external，构建门禁必须证明未被内联。ESM 实例身份是解析后的绝对 URL。

不能共享时（第二份 SDK 副本、不同 realpath、Worker、子进程、CJS、原生模块加载失败、canary 已存在）必须 fail-closed，不得建立独立生产身份，不得借用第一份封印内部状态。Worker / 子进程即使能看到某类原生进程全局标志，也只用于拒绝，不用于继承 Authority（ADR-BA-06）。

### 2.6 OpenBot 不在 CogniWeave 内复制 IdP

装配阶段需要的 Trusted Principal Provider 与 Durable Delegation Store，只能由官方集成契约接入（第 7 节），在官方启动路径内部构造并经装配守卫祝福。不得用 `createDenyByDefaultPrincipalProvider()`、`createMemoryDelegationAuthorizationStore()`、调用方传入的对象，或环境变量里的“已是生产”声明来填补 `createRealProductionPrincipalProvider()` / `createRealProductionDelegationStore()` 的硬失败。在集成未完成时，官方生产装配必须继续 fail-closed（503 / `required_service_missing`），这是正确行为。

---

## 3. 源码变更矩阵（Source change matrix）

下表是获批并获得**单独实现授权**之后才允许修改的范围。本轮不实施。每一项都追溯到现有源码位置或明确的新模块。

### 3.1 必须修改的现有文件

| 现有位置 | 当前行为 | 获批后要求的变更 | 安全性质 |
|---|---|---|---|
| `src/auth/process-trust.ts`：`applyOfficialProductionTrustEstablishment()`（第 356–381 行） | 凭 `productionRequested` / `simulated` 把 `productionTrustEstablished` 置真 | **删除或废止该函数的建立能力。** 不得再从冻结声明建立身份。若保留符号，必须变为不可从任何公开路径到达、且在生产路径上无条件拒绝的死代码移除项。新的非公开函数（建议名仅作实现标识，例如 `recordProductionIdentityAfterVerifiedCommitObservation()`，最终名称不得成为公开导出）只能在官方启动路径证明方案 B 观察成功后写入 `mode: "production"`、`productionTrustEstablished: true`、`establishment: "established"` | P0-01：环境不再建立身份 |
| 同文件：`captureEnvironmentClaim()` / `frozenEnvironmentClaim`（第 154–237 行） | 捕获 mode、authority 字符串、后端、密钥 | 继续冻结为**配置声明**。`productionRequested` 只驱动边界拒绝，不驱动身份。`authorityId` 不得单独授权。密钥仍不得进入审计 | 环境是配置输入 |
| 同文件：`isProductionTrustBoundaryActive()`（第 272–277 行） | 声明或已建立即可激活边界 | 保持“请求生产或已建立或 failed_closed 不得当普通非生产”的拒绝语义；但必须区分 `productionRequested` 与 `productionTrustEstablished`。任何新分支都不得在失败时把边界降为普通非生产 | 失败不静默降级 |
| 同文件：`markOfficialProductionTrustFailedClosed()`（第 388–399 行） | 若已是 production 则保持 established | 线性化之前的失败必须进入 `failed_closed` / `mixed_or_invalid`（或等价拒绝态），`productionTrustEstablished` 必须保持 `false`。线性化之后的运维失败不撤销身份（第六轮 §6.8） | 线性化前失败 ≠ 已建立 |
| 同文件：`installSimulatedProcessTrustForTests()`（第 407–451 行） | 测试可安装 simulated 生产快照 | 继续非公开、继续拒绝覆盖真实生产、继续要求测试夹具标记。不得出现在 typings。不得成为真实 Authority 替代。release 构建不得识别测试控制 FD | 测试双不得成为信任根 |
| 同文件：模块级 `snapshot` 单例（第 238–244 行） | 仅对当前模块实例唯一 | 该状态必须进入发布的 `dist/process-trust.js`，不得被 index/cli/official-start 内联。初始化时登记进程级 canary（`Symbol.for` 仅检测第二实例）。第二实例 fail-closed | P0-03 |
| `src/auth/production-bootstrap.ts`：`bootstrapProductionTrustedRuntime()`（第 431–544 行） | 调用 `applyOfficialProductionTrustEstablishment()`，再创建 Store / Engine / Server | 改为 attach-or-refuse，见 §2.4。删除对 `applyOfficialProductionTrustEstablishment()` 的调用。拒绝路径不得创建/连接 Store、不得 migration、不得 recover journal、不得返回生产 Runtime。成功附着不得签发新 permit、不得第二份装配 | P0-01；ADR-BA-01 |
| 同文件：`resolveProductionEngineConfig()` / `createOfficialProductionStores()`（第 259–318 行） | 身份升级后即可 `createPgSqlClient` 与官方 bundle | 仅允许从官方启动路径、在线性化与身份写入之后调用。必须继续拒绝 memory/placeholder 真实生产 Store，继续拒绝调用方注入 | §6.10 副作用门禁 |
| 同文件：`createRealProductionPrincipalProvider()` / `createRealProductionDelegationStore()`（第 330–342 行） | 硬失败 | **保持为集成阻塞点**，直到第 7 节契约由 OpenBot 官方实现接入。不得改为内存默认或参数注入。接入后仍须经装配守卫祝福，且只在官方启动路径内部构造 | OpenBot 边界 |
| 同文件：`runAssemblyGuard()` / blessed WeakSet（第 88–91、344–424 行） | same-bundle 祝福 | 祝福集合与审计表必须与生产槽位一样位于共享进程级模块，否则双 bundle 会互相不认官方对象 | P0-03 |
| `src/auth/trusted-runtime.ts`：`issueProductionRuntimePermit()`（第 261–280 行）、`createSealedProductionRuntime()`（第 295–345 行） | 要求 `productionTrustEstablished`，写 once 槽位 | 继续非公开。permit 只能由官方启动路径在线性化后签发。槽位、permit WeakSet、`sealedAssemblies` 中的**生产**装配必须迁入 Canonical Process Trust Module（或与其同样被 external 的紧密附属模块，且不得被 bundle 内联）。不得公开导出。`createTrustedRuntime()` 继续拒绝生产建立 | 公开函数名不是边界；P0-03 |
| 同文件：`resolveTrustedRuntimeAssembly()` 等（第 186–230 行） | 非公开解包 | 继续禁止出现在 `src/index.ts`、`dist/index.d.ts` 与包根导出。官方启动路径可在同一共享模块内使用 | 导出允许清单 |
| `src/index.ts` 第 479–488、549–558 行 | 导出公开 bootstrap 与 `runCogniWeaveCli` | 保留名称；不新增签发、消费、解包、permit、官方启动内部接口。typings 必须把 `bootstrapProductionTrustedRuntime` 描述为附着或拒绝，而不是“零参建立生产 Runtime”。不导出 `applyOfficialProductionTrustEstablishment` 或任何替换消费原语 | 公开 API |
| `src/cli.ts`：`runCogniWeaveCli()` 第 874–893 行 | 边界激活且 `serve` 时调用公开 bootstrap | 删除该建立路径。未线性化则所有生产相关命令失败关闭。已线性化则仅允许附着，不得再次建立。`bootstrapAdapterBundle` / `buildCogniWeaveServePlan` / `buildCogniWeaveCliConfigSnapshot`（第 548、733、753 行）在生产请求未线性化时不得创建 Store | P0-01 |
| `bin/cogniweave.mjs` 第 5–16 行 | 直接 import `dist/cli.js` 并 `runCogniWeaveCli()` | 改为官方启动顺序的薄包装：检测受控协议 FD / 官方入口前置条件；满足则把控制权交给 `dist/official-start.js`；否则失败关闭并明确“普通调用不是信任根”。不得在缺少 Authority 时回退到当前行为 | P0-01；ADR-BA-02 |
| `package.json`：`files`、`exports`、`bin`、`sideEffects`（第 5–23、26–43 行） | 只发布 index/cli/models/contracts；`sideEffects: false` | `files` 必须加入 `dist/process-trust.js`（及 typings 若有）、`dist/official-start.js`、以及经门禁的原生制品（启动器可执行文件与 Child 侧 `.node`，不得把私钥或 Deployment Credential 打进包）。`exports` **不得**把 process-trust 内部铸造/消费接口或 official-start 变成普通应用可 `import` 的公开铸造 API。`sideEffects` 必须把 `dist/process-trust.js`（及其它有模块求值副作用的官方入口）列为有副作用，禁止被 tree-shake 掉。`bin.cogniweave` 可继续指向包装后的 `bin/cogniweave.mjs` | P0-03；发布面 |
| `scripts/build-sdk.mjs`：`JS_ENTRIES`、`PUBLISHED_DIST_FILES`、`bundleJavaScript()`、`assertSafePublishedLayout()`、typings 禁名单（第 18–39、67–111、149–168 行） | 双入口全部 bundle；禁止额外 dist 文件 | 单独发射 `dist/process-trust.js` 与 `dist/official-start.js`；对 index/cli/official-start 的 esbuild 配置必须 `external` 该 Canonical 模块及原生 addon。门禁必须：(1) 允许并要求这些新文件存在；(2) 继续禁止 `journal/repair`、`canonical-resolver-registry` 等内部模块成为独立可执行文件；(3) 用源码/字符串断言证明 `dist/index.js` 与 `dist/cli.js` 没有内联 process-trust 的模块私有状态（例如强制存在 `from "./process-trust.js"` 且不包含快照变量的内联实现）；(4) typings 禁名单扩展到新的消费/解锁/permit/解包符号，同时仍导出 attach-or-refuse 的 bootstrap 名称 | P0-03 |
| `src/runtime/bootstrap.ts` 第 26–48 行 | 边界激活时拒绝，提示使用 bootstrap | 保持拒绝；文案不得再暗示公开 bootstrap 能建立身份。可指向官方启动路径 | P0-01 |
| `src/runtime/in-memory-engine.ts`：`createProductionEngine()` / `productionConstructionGate` / 构造器（第 703–851 行） | 要求 `isProductionProcess()`，same-bundle 门闩 | 门闩状态必须共享。`isProductionProcess()` 只在线性化后为真，因此普通构造在仅有环境声明时继续拒绝。官方构造只在官方路径、线性化之后打开门闩 | P0-03；副作用 |
| `src/adapters/factory.ts`：`createOfficialProductionAdapterBundle()` / `officialProductionBundleGate` / `createAdapterBundle()`（第 26–63、95–99 行） | 同样依赖 `isProductionProcess()` 与模块门闩 | 门闩必须共享。官方工厂不得在线性化前打开。公开 `createAdapterBundle()` 在边界激活时继续拒绝 | P0-03 |
| `src/adapters/postgres-client.ts`：`createPgSqlClient()`（第 35–38 行） | 只拒绝 mixed | 在 `isProductionTrustBoundaryActive()` 且尚未线性化/非官方门闩时必须拒绝。官方路径仅在线性化后使用封印连接串，不得重读可变 `process.env` | 副作用门禁 |
| `src/migration/local-to-postgres.ts`：`migrateLocalCanonicalToPostgres()`（第 67–70 行） | 只拒绝 mixed | 同上：生产请求或已建立边界下，公开迁移必须拒绝；不得作为官方启动的隐式步骤除非在线性化之后且由官方路径显式执行 | 副作用门禁 |
| 已有 mixed 守卫的 Store 构造器：`src/storage/in-memory.ts`、`src/adapters/local-metadata.ts`、`postgres-metadata.ts`、`neo4j-graph.ts`、`pgvector-vector.ts`、`metadata.ts`、`graph.ts`、`vector.ts` | 构造前 `assertNotMixedOrInvalidProcessConfiguration()` | 保持 mixed 拒绝，并在生产边界激活且非官方门闩时拒绝创建。避免“只挡 bundle、不挡直接构造”的缺口扩大 | 副作用门禁 |
| `src/errors.ts`：`ProductionBootstrapFailureReason`（第 84–97 行） | 现有 13 个原因 | 增加实现可观察的失败原因（不得用它们做降级成功路径），至少覆盖：`authority_missing_or_unverified`、`authority_forged`、`authority_replayed`、`launcher_credential_mismatch`、`child_credential_mismatch`、`commit_owner_dead`、`commit_not_recoverable`、`commit_timeout`、`commit_state_invalid`、`shared_trust_state_unavailable`、`unsupported_platform`、`worker_or_subprocess_production_forbidden`、`duplicate_trust_module_instance`。现有 `process_not_production`、`public_api_not_production_authority`、`required_service_missing` 等保持 | 可审计失败 |
| `src/auth/r5-a-r1-package-exports.test.ts` 及 R5-B 测试 | 固化旧 `PUBLISHED_DIST_FILES`；部分用例期望环境即可建立身份 | 更新发布白名单与 typings 禁名单；**反转**“冻结 env + 公开 bootstrap ⇒ 生产身份”的期望为拒绝；保留“env 变更不能改写 claim”“mixed 拒绝”“公开解包助手不泄漏”等非回归。新增第 8 节对抗测试。测试控制 FD / 屏障只存在于测试构建 | 测试矩阵 |

### 3.2 必须新增的模块（获批后方可创建）

| 新模块 / 制品 | 职责 | 不得做的事 |
|---|---|---|
| `src/auth/process-trust.ts` 构建出的 `dist/process-trust.js`（Canonical Process Trust Module，可能伴随最小 typings，但 typings 不得暴露铸造接口） | 唯一持有：冻结 claim、生产身份快照、Authority 消费标记、装配准备/失败闭状态、提交状态机（含 `COMMIT_VERIFIED`、`PRODUCTION_ACTIVE`、`ABORTED`）、生产 Runtime 槽位与生产装配表、官方工厂/Engine 门闩、canary 登记。向 index/cli/official-start 只提供查询、拒绝与（对官方启动路径）受守卫的写入 | 不成为公开 npm export 的铸造 API；不在 JS 里模拟健壮互斥量；不把 canary 当授权 |
| `src/official-start.ts` → `dist/official-start.js` | 官方 Child 启动顺序：协议握手、调用原生提交权观察、请求共享模块写入身份、然后官方装配与可选 listen | 不签发 AUTHORITY / COMMIT；不在线性化前创建 Store；不作为 `package.json` exports 的普通应用入口 |
| `native/cw-launcher`（名称可在实现时微调，但角色不可变） | 受权启动器可执行文件：实例记录、socketpair、memfd、所有者线程上的 robust mutex、`clone3`、降权 exec、握手、验证 READY、写 `commit_word`、解锁 | 不得用无 pidfd 的 `child_process.spawn` 充当派生；不得在应用 UID 下放置签名私钥；不得把解锁放到非所有者线程 |
| `native/cw-commit-authority`（N-API `.node`，Child 侧） | 映射 memfd、核验魔数/版本/inode、`COMMIT_VERIFIED` 前的“被他方持有”观察、带超时的 clocklock、读取 `commit_word`、观察后解锁、关闭与解除映射 | 不得提供“consistent 后当作成功提交”的公开成功路径；不得把 JS `Atomics` 包装成 robust mutex；release 构建不得暴露测试注入符号 |
| 协议编解码模块（官方启动路径内部，例如 `src/auth/bootstrap-protocol.ts`，不公开导出） | RFC 8949 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519、消息状态机、`SCM_CREDENTIALS` 校验的 JS 编排（系统调用仍走原生） | 不把 ACK 当激活；不在无原生提交权时降级为 poll+CAS |

若实现选择把生产槽位放在与 `process-trust.js` 分离的第二个 published 文件中，则该文件必须同样被所有入口 external、同样纳入 `files` / 发布白名单 / 依赖门禁，并且只能由 Canonical 模块再导出受守卫接口。不选择“仅靠 `Symbol.for` 共享可变身份状态”作为信任状态本身（ADR-BA-04）。

### 3.3 明确不改或不得削弱的文件

- 不得为了“先让生产跑起来”而修改 `src/auth/canonical-scope.ts` / `src/auth/authorize.ts` / `src/rest/node-server.ts`，把缺失 Principal / Binding 从 503 改为回退 `headers`、`ctx.bindings` 或 `delegatedActorFor`。
- 不得把 `createDenyByDefaultPrincipalProvider` / `createMemoryDelegationAuthorizationStore` 接进真实生产装配。
- 不得在本阶段开始 CW-09-03，或把 PR #2 合并到 main。
- 不得把第六轮威胁模型文件改写成“已实现”。

---

## 4. 原生实现边界（Native implementation boundary）

Node.js/TypeScript 不得模拟 POSIX 进程共享健壮互斥量语义。本节把方案 B 落到可实现的原生分界，并区分**进程所有权**与**线程所有权**。手册依据：`pthread_mutexattr_setpshared(3)`、`pthread_mutexattr_setrobust(3)`、`pthread_mutex_lock(3)`、`pthread_mutex_clocklock(3)`、`pthread_mutex_consistent(3)`、`set_robust_list(2)`、Linux `Documentation/locking/robust-futexes.rst` 与 `robust-futex-ABI.rst`、`memfd_create(2)`、`mmap(2)`、`pidfd_open(2)`、`poll(2)` / `ppoll(2)`、`clone3(2)`、`unix(7)` / `socket(7)`（`SOCK_SEQPACKET`、`SCM_CREDENTIALS`、`SCM_RIGHTS`）。

### 4.1 为何必须原生

健壮互斥量的死亡通知依赖于拥有者线程在 `do_exit()` 时，内核遍历该线程注册的 robust list，并在仍持有的 futex 字上设置 `FUTEX_OWNER_DIED`（`0x40000000`）。该 list 通过 `set_robust_list(2)` 注册；glibc 在使用 `PTHREAD_MUTEX_ROBUST` 时代表该**线程**维护 list。V8 / libuv 的 JavaScript 线程模型、`Atomics.wait`、`Promise`、以及进程内 `worker_threads` mutex，都不会按该 ABI 把锁登记到 `robust_list`。因此：

- 不得在 JS 中“实现一套看起来像 EOWNERDEAD 的状态机”；
- 不得把 `pidfd poll` 成功后的 JS 赋值写成解锁等价物；
- Child 与 Launcher 对互斥量的 init / lock / unlock / clocklock / 销毁必须发生在已注册 robust list 的原生代码中。

这与已要求的 `clone3`、`SOCK_SEQPACKET`、`SCM_CREDENTIALS` 同属一类原生能力（第六轮 §5.11.9）。

### 4.2 角色与线程模型

**Launcher。** 推荐独立原生可执行文件 `native/cw-launcher`（C 或 Rust，链接具备健壮互斥量的 pthread/glibc 或经验证的等价 libc）。若实现坚持“Node 宿主 + 原生 addon”作为启动器，则 addon 必须创建并固定一条**专用所有者线程** `T_owner`，所有 init / lock / 写 `commit_word` / unlock 只能在 `T_owner` 上执行；不得使用随意的 libuv 线程池线程，因为池线程可能返回并退出。本设计更推荐独立可执行文件，以避免把所有者线程绑在 Node 事件循环生命周期上。

**Child。** 降权后 exec `node dist/official-start.js`（或同等官方入口）。Child 通过 N-API 模块 `cw-commit-authority` 映射并观察互斥量。N-API 调用必须在明确的原生上下文中完成 clocklock；不得把阻塞的 clocklock 放到会在持锁期间被销毁的临时池线程上而不登记 robust list。Child 在观察成功并解锁互斥量之后，不再持有提交权；生产身份存在于 Canonical Process Trust Module，而不是长期持有该互斥量。

### 4.3 共享内存与 FD 所有权

启动器在创建 `socketpair` 之前：

1. `memfd_create` 创建匿名文件，设置合理密封（如 `F_SEAL_SHRINK`；不得在交付后被 Child 截断破坏 ABI，同时须评估封印与映射大小的兼容）；
2. `mmap(..., MAP_SHARED)`；
3. 写入固定魔数与版本；初始化 `commit_word = UNRELEASED`；
4. `pthread_mutexattr_init` → `pthread_mutexattr_setpshared(..., PTHREAD_PROCESS_SHARED)` → `pthread_mutexattr_setrobust(..., PTHREAD_MUTEX_ROBUST)` → `pthread_mutex_init`；
5. 立即在 `T_owner` 上 `pthread_mutex_lock`，保留提交权；
6. 记录 memfd 的 `st_dev` + `st_ino` 为 `commit_auth_memfd_inode`，写入启动实例 `S`（第六轮键 30）。

AUTHORITY 的 `SCM_RIGHTS` 恰好按顺序传递：启动器进程级 `pidfd`，然后是该 `memfd`。其它线上帧不得传 FD。Child 必须核对 FD 类型、inode 与 `S`、映射大小与魔数；`MSG_CTRUNC`、缺失、多余或顺序错误一律失败关闭。Child 不得再把 memfd 传给其它进程。双方在 `PRODUCTION_ACTIVE` 或 `ABORTED` 之后关闭各自 FD 并 `munmap`；启动器在终态销毁创建者侧引用。不得留下无超时的等待或未关闭的映射。

进程级 `pidfd` 标识的是启动器**进程**，用于 ADR-BA-18 的存活观察与实例绑定，**不是**互斥量所有者。互斥量所有者是 `T_owner` 的 TID。二者必须同时被设计，不得互相替代（§4.8）。

### 4.4 锁的初始化、所有权、COMMIT 与解锁

合法正向路径（握手前段仍按第六轮 §6）：

1. 启动器持有锁，发送合法 COMMIT（发送不是线性化）；
2. Child 验证 COMMIT 帧（含 `SCM_CREDENTIALS`、绑定、签名、第 5.4.1 节 `poll` / `ppoll`），进入 `COMMIT_VERIFIED`；验证失败不得请求解锁；
3. Child 发送恰好一次 `COMMIT_VERIFIED_READY`；
4. 启动器验证该帧（发送时凭据、子进程 `pidfd` 实例、nonce、`authority_id`、`S`、inode、时间有效性）；
5. 仍在 `T_owner` 上、仍持有锁时，以 release 语义把 `commit_word` 写为 `RELEASED`，并写入与本次 COMMIT 绑定的 `authority_id` / nonce 摘要；
6. **同一线程**成功 `pthread_mutex_unlock`。这一时刻是唯一线性化点；
7. Child 使用不可回拨时钟的带超时 `pthread_mutex_clocklock`（不得以 `CLOCK_REALTIME` 作为唯一依据；见第六轮 §6.13 / `CLOCK_BOOTTIME`）尝试加锁；
8. 返回 0 且 `commit_word == RELEASED` 且摘要一致：Child 解锁互斥量（释放观察权），然后将本地协议状态记为 `PRODUCTION_ACTIVE`，并请求共享模块写入生产身份，之后才允许 Store / listen；
9. 返回 `EOWNERDEAD`、`ENOTRECOVERABLE`、超时、`commit_word` 仍为 `UNRELEASED`、摘要不匹配、魔数/inode 不匹配或任何歧义：`ABORTED`。观察到 `EOWNERDEAD` 时**禁止**调用 `pthread_mutex_consistent` 并把结果当作合法提交。

### 4.5 Child 加锁、提交状态核验、解锁与清理

- `COMMIT_VERIFIED` 之前，Child 不得以激活为目的加锁。允许只读或 `pthread_mutex_trylock` 得到 `EBUSY` 以确认“被他方持有”；若 trylock 意外得到 0（锁未被启动器持有），必须立即视为协议失败并不得把该次获得写成激活。
- 观察成功后 Child 必须解锁，然后清理映射与 FD。Child 不得在持锁情况下进入生产服务，以免把提交权对象变成长期运行锁。
- 清理不得早于终态判定：过早 `munmap` 可能破坏对端的 robust list 路径（见 §4.10 残余）。

### 4.6 `EOWNERDEAD` 与 `ENOTRECOVERABLE`

依据 `pthread_mutexattr_setrobust(3)` 与 `pthread_mutex_lock(3)`：

- 所有者在未解锁时死亡（线程退出、进程退出导致该线程 `do_exit`、Linux 上所有者对进程共享健壮互斥量执行 `execve(2)` 等已记载情形），后继 `pthread_mutex_lock` / `clocklock` **成功并返回 `EOWNERDEAD`**，表示原所有者已不存在且互斥量可能不一致。对本协议，这是失败关闭条件，不是恢复条件。
- 若某持有者在 `EOWNERDEAD` 后未 `pthread_mutex_consistent` 就解锁，随后加锁得到 `ENOTRECOVERABLE`。本协议的 Child 本就不会在生产路径上 consistent；该返回值同样失败关闭。
- 测试可以注入这两类返回，但 release 构建不得提供把它们转换成成功提交的开关。

### 4.7 被中断的调用与线程取消

- `sendmsg` / `recvmsg` / `ppoll` 遇 `EINTR`：只允许在同一协议步骤内完整重试；无法完整重试则失败关闭。不得把短发送或半帧当作成功（SEQPACKET 上短发送视为失败，第六轮 §5.9）。
- `pthread_mutex_unlock` 返回 0 即线性化已发生；若返回错误，提交权应仍被持有，启动器必须失败关闭且不得再假装已线性化。
- `T_owner` 在持锁期间应禁用可取消性（`pthread_setcancelstate`），或保证取消被视为所有者死亡而不是干净解锁。不得在取消处理程序里执行“成功路径”的 `commit_word = RELEASED` + unlock，除非该路径完整满足第 4.4 步的全部验证（实际上取消时应走向 ABORT，让 Child 见 `EOWNERDEAD` 或超时）。
- JS 侧不得在 Child clocklock 进行中拆除 N-API 模块或强制终止该工作线程而不走失败关闭。

### 4.8 启动器线程退出对启动器进程退出：进程所有权 ≠ 线程所有权

这是方案 B 实现中必须写进代码审查清单的分界：

| 事件 | 进程级启动器 `pidfd`（`poll`/`ppoll`） | 健壮互斥量 | 协议结果 |
|---|---|---|---|
| `T_owner` 仍持锁并存活，进程内存活 | 通常仍为 Running（返回 0） | 仍被合法持有 | 等待合法解锁或超时 |
| `T_owner` 在持锁期间退出，但启动器进程其它线程仍在运行 | **仍可能显示 Running** | 内核应设 `FUTEX_OWNER_DIED`（list 完好时）；Child 见 `EOWNERDEAD` | **必须 `ABORTED`**。不得因为 pidfd 仍 Running 就等待“即将到来的干净解锁” |
| 启动器进程在持锁期间退出（含 `SIGKILL`） | zombie：`POLLIN`；reap 后：`POLLHUP` | 所有者线程随 `do_exit` 退出；list 完好时应设 `FUTEX_OWNER_DIED` | `ABORTED`（`EOWNERDEAD` 或超时）。pidfd 观察用于帧验证窗口（事实 C），不替代互斥量 |
| 成功解锁之后，启动器进程或 `T_owner` 退出 | pidfd 随后可读 | 已干净释放；Child 后到的加锁应返回 0 | 不撤销事实 A。Child 的后到观察仍须核对 `commit_word` |
| 仅非所有者线程退出 | 进程仍在，pidfd 通常 Running | 无 `OWNER_DIED` | 不影响提交权；不得把任意线程退出当成线性化 |

因此：**进程级 `pidfd` 不能替代互斥量所有者的线程生命周期分析。** `pidfd` 回答“该进程实例是否已成为 zombie / 已被 reap”；互斥量回答“提交权是否被活着的所有者干净释放，或是否在持有期间因所有者线程死亡而损坏”。Child 不得把二者拼成“pidfd 仍 Running ⇒ 可以把本地状态写成 PRODUCTION_ACTIVE”。也不得在 `T_owner` 已死、进程仍活时把后续某个非所有者线程的解锁当成合法线性化；那种解锁若发生，属于实现缺陷，测试必须覆盖“错误线程调用 unlock”并失败关闭。

Linux `execve(2)` 在进程共享健壮互斥量上会使等待者收到 `EOWNERDEAD`（`pthread_mutexattr_setrobust(3)` 记载）。启动器在持锁期间不得 exec 覆盖自身；Child 更不得要求启动器在持锁时 exec。

### 4.9 FD 关闭与映射寿命、共享内存损坏与重放

- 关闭 memfd 而不 `munmap`，映射仍可存在；`munmap` 后访问是未定义行为。终态顺序应明确：判定终态 →（Child 若持观察锁则先 unlock）→ `munmap` → `close`。
- 启动器在解锁前因实现错误 unmap，属于第 11 节残余：内核可能无法设 `FUTEX_OWNER_DIED`，Child 必须超时失败关闭，不得死等。
- 损坏的魔数、版本、对齐不正确的 `pthread_mutex_t`、随机覆写 futex 字：`EINVAL`、`ENOTRECOVERABLE`、死锁或超时，全部失败关闭。
- 重放另一个握手的 memfd：inode 与 `S` / 键 30 不符，拒绝。把当前 memfd 转交给第三进程：接收者不是本启动实例，不得激活；原 Child 若失去唯一映射约定，按协议失败关闭或保持已线性化的唯一实例，不得出现第二个 Assembly（第六轮 T-11 / XT-07-E）。
- 共享页上的 `commit_word` 不是签名替代；没有干净解锁的 `RELEASED` 字（例如 Child 自己写入）不得授权。Child 在持锁前改写共享页属于攻击，启动器不得在验证 READY 失败后仍解锁。

### 4.10 不支持的平台与内核行为

生产身份建立要求 Linux 5.3+，以及 `SOCK_SEQPACKET`、`SCM_CREDENTIALS`、`SO_PASSCRED`、`pidfd`、`CLOCK_BOOTTIME`、`PTHREAD_PROCESS_SHARED` + `PTHREAD_MUTEX_ROBUST` 与可注册的 robust list（第六轮 §5.7）。不可用时必须在官方启动路径一开始就失败关闭，不得静默改用 `SOCK_STREAM`、poll+CAS、文件锁或 JS 原子。非 Linux、跨 PID 命名空间派生、或未经评审的 libc（必须在构建与运行时探测 robust mutex 实际行为，而不是只检查宏）一律不得声称支持本设计下的生产建立。

### 4.11 明确不能提供的保证与不可实现边界

下列保证若被写成“将由实现提供”，应视为设计错误：

1. **不存在**由 Child 发起的单一内核系统调用，能同时证明父进程此刻仍在执行、并把 Child 本地状态改为 `PRODUCTION_ACTIVE`（第六轮 §5.11、风险 13）。
2. 方案 B **不证明**事实 B：启动器在线性化之后、或在 Child 本地存储那一条指令上仍然存活。
3. 若 robust list 被严重破坏，或映射在 `do_exit()` 前被解除，内核可能无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞（`robust-futex-ABI.rst`）。本协议只提供**超时失败关闭**，不提供比内核更强的死亡通知保证。
4. JavaScript 原子、Promise、本地 mutex、`pidfd poll` 都不是选定的跨进程同步原语。

若某次实现无法真正提供 `T_owner` 上的 robust list 绑定，正确行为是报告该边界不可实现并拒绝生产建立，而不是发明形式上的保证。

---

## 5. 状态机与线性化定义（State machine and linearization）

协议状态与消息以第六轮 §6.2、§6.3、§6.7、§6.8 及 ADR-BA-10、17、19 为准。本节只把它们与**源码中的进程信任状态**对齐，并固定线性化点。不重开 ACK 不是激活许可这一约束。

### 5.1 进程信任状态与协议状态的关系

Canonical Process Trust Module 必须同时能表达（字段名可实现微调，语义不可削弱）：

| 字段 | 线性化前合法值 | 线性化后 |
|---|---|---|
| `productionRequested` | 冻结 claim；可为 true | 不变 |
| `mode` | `non_production` | 仅在观察成功后为 `production` |
| `productionTrustEstablished` | `false` | 观察成功后为 `true` |
| `establishment` | `unestablished` 或 `failed_closed` | `established` |
| `configurationState` | `non_production` 或 `mixed_or_invalid` | `production`（仅在已建立时） |
| 协议阶段 | `UNTRUSTED` … `COMMIT_VERIFIED` / `ABORTED` | `PRODUCTION_ACTIVE` |

`isProductionProcess()` 必须继续定义为 `mode === "production" && productionTrustEstablished`，因此在仅有环境声明时为 false。`isProductionTrustBoundaryActive()` 必须在 `productionRequested && !mixed`、已建立、或 failed_closed 需要保持拒绝时为 true，以免失败后落入可注入的普通非生产。

### 5.2 唯一线性化点

唯一线性化点是：

> 启动器在已经发送合法 COMMIT，并且已经接收并验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的 Commit Authority 所有者（`T_owner`），成功执行 `pthread_mutex_unlock`（或等价健壮 futex 解锁）的那一时刻。

这是进入协议状态 `PRODUCTION_ACTIVE` 的实现方式（ADR-BA-10 + ADR-BA-17）。已经退出的线程/进程不能执行该解锁。持有期间死亡由内核尝试设置 `FUTEX_OWNER_DIED`；Child 观察到 `EOWNERDEAD` 或超时，不得进入 `PRODUCTION_ACTIVE`。

Child 随后的：

- 干净加锁（返回 0）；
- 核对 `commit_word`；
- 把本地协议状态记为 `PRODUCTION_ACTIVE`；
- 调用共享模块写入 `productionTrustEstablished`；
- 创建 Store、开放 Runtime、listen；

都是对已经发生的线性化的观察与副作用门禁。它们**不是**第二个线性化点，也**不证明**启动器仍然存活。

### 5.3 事实 A/B/C/D（保持第六轮定义）

- 事实 A：线性化已发生，协议为 `PRODUCTION_ACTIVE`。
- 事实 B：启动器在线性化之后仍存活——**不可证明，协议不承诺**。
- 事实 C（L-verify）：帧验证窗口内对启动器 `pidfd` 的 `poll` / `ppoll` 显示 Running。必要但不是事实 A。
- 事实 D（L-linearize）：启动器在解锁时是活着的所有者。方案 B 用事实 D 建立事实 A。

没有事实 D 就没有事实 A；没有事实 A 就不得写入生产身份。有事实 A 后，启动器随后退出不撤销。

### 5.4 必须覆盖的时序（实现与测试共用）

| 时序 | 线性化？ | 生产身份 | 副作用 / Runtime 开放 |
|---|---|---|---|
| 环境变量已设置，任何公开 API 或直接 CLI | 否 | 否 | 否 |
| AUTHORITY 伪造、重放、错误启动器/Child 凭据 | 否 | 否 | 否 |
| Child 在 READY 之前退出 | 否；启动器不得解锁“代为激活” | 否 | 否 |
| Child 已 READY、启动器尚未解锁，Child 退出 | 否；启动器见子进程退出后 `ABORTED`，不得仍解锁 | 否 | 否 |
| 启动器在持有期间线程退出或进程退出 | 否（`EOWNERDEAD` 或超时） | 否 | 否 |
| 启动器已解锁，Child 尚未加锁，启动器退出 | 是（事实 A 已成立） | 允许在 Child 完成观察后写入 | 允许在观察之后 |
| Child 干净加锁并核对后解锁 | 观察完成，不是第二线性化点 | 写入 | 此后才允许 |
| 线性化之后启动器退出 | 不撤销 | 保持 | 保持 |

`ENOTRECOVERABLE`、无效共享内存、错误 FD 关闭、重放 memfd：一律未线性化（若解锁尚未发生）或不得产生第二个 Assembly（若已线性化）。

---

## 6. 公开 API / 导出允许清单（Public API / export allowlist）

一条原则：公开函数名称、未导出、或 TypeScript `private` 都不是安全边界。安全边界是：生产身份只能由官方启动路径在方案 B 观察之后写入共享模块；公开面不能到达写入端。

### 6.1 允许继续作为公开导出的符号（语义约束）

下列名称可以保留在 `src/index.ts` / `dist/index.d.ts` / 包根，但生产语义如下：

| 符号 | 允许的公开语义 | 禁止的公开语义 |
|---|---|---|
| `bootstrapProductionTrustedRuntime` | attach-or-refuse：仅附着已线性化且已装配的生产 Runtime；否则抛出 `ProductionBootstrapError` | 建立、消费、提升身份；发起握手；调用任何 establishment 写入端；创建 Store |
| `getProductionAssemblyAudit` / `getEngineProductionAssemblyAudit` | 只读、红acted 审计；找不到则 `undefined` | 提交审计以绑定或替换装配 |
| `submitProductionAssemblyAudit` | 恒为 `false`，不绑定 | 任何成功绑定 |
| `listFailedProductionBootstrapAudits` | 只读失败审计（不得含密钥） | 用审计重放建立 |
| `isProductionProcess` / `getSealedProcessTrustMode` | 只读查询 | 写入或“请求后即为生产” |
| `createTrustedRuntime` / `createImplicitLocalRuntime` / `isVerifiableTrustedRuntime` | 仅非生产装配 | 生产身份或替换生产槽位 |
| `createCogniWeaveRuntime` | 仅非生产；边界激活时拒绝 | 生产装配 |
| `runCogniWeaveCli` / `parseCogniWeaveCliArgs` 等 CLI 助手 | 非生产 CLI；或已线性化后的附着式 serve | 独立生产建立；未线性化时的 `serve` / schema / recover / doctor |
| `createAdapterBundle` / `InMemoryCogniWeaveEngine` | 非生产；边界激活时拒绝 | 获得生产 Canonical Store |
| `createPgSqlClient` / `migrateLocalCanonicalToPostgres` | 非生产；边界激活或生产请求未线性化时拒绝 | 生产连接或迁移授权 |
| `createDenyByDefaultPrincipalProvider` / `createMemoryDelegationAuthorizationStore` / `createAuthoritativeBindingQueryFromMetadataStore` | 非生产或测试双 | 官方生产服务 |
| 其它现有领域 API（atom、journal 查询、REST 类型等） | 保持既有能力，但若进入生产 Engine，授权仍走封印装配内的官方服务 | 从请求体注入 Provider / Binding / Delegation |

`package.json` exports 允许清单（公开说明符）：

- `"."` → `dist/index.js` + `dist/index.d.ts`
- `"./models"`、`"./contracts"`（保持数据契约，不得通过它们泄漏信任内部）
- `"./cli-entry"` 若保留，只能指向不能独立建立生产身份的包装；推荐使该说明符与 `bin/cogniweave.mjs` 一样进入官方启动顺序或在缺少通道时拒绝

可以**发布但不得成为公开铸造 export** 的文件：`dist/process-trust.js`、`dist/official-start.js`、原生制品。普通应用 `import "@cogniweave/sdk/process-trust"` 或 `import "@cogniweave/sdk/official-start"` 必须继续被包导出门禁拒绝（测试已禁止 `@cogniweave/sdk/auth/process-trust` 这类说明符，获批后应把新说明符一并列入禁止列表，除非有经过审查的、只读且无写入端的查询说明符——本设计不要求增加任何新的公开说明符）。

### 6.2 禁止成为公开生产信任建立能力的符号

下列符号（及任何改名后的等价物）不得出现在 `src/index.ts` 导出、`dist/index.d.ts`、`dist/models.d.ts`、`dist/contracts.d.ts`、包根运行时导出，或新的公开 subpath 中：

- `applyOfficialProductionTrustEstablishment`
- 任何替换的身份写入端，包括但不限于 `recordProductionIdentityAfterVerifiedCommitObservation` 这类官方写入函数
- `issueProductionRuntimePermit`
- `createSealedProductionRuntime`
- `createProductionEngine`
- `createOfficialProductionAdapterBundle`
- Trusted Runtime 装配解包助手：`resolveTrustedRuntimeAssembly`、`SealedTrustedRuntimeAssembly`、`bindEngineTrustedRuntime`、`resolveEngineTrustedRuntime`、`getSealedProductionRuntimeSlot`、`getTrustedRuntime`
- 测试专用安装助手：`installSimulatedProcessTrustForTests`、`runWithSimulatedProductionProcess`、`clearSimulatedProductionRuntimeSlot`
- `markOfficialProductionTrustFailedClosed`、`isProductionTrustBoundaryActive`、`isMixedOrInvalidProcessConfiguration`、`assertNotMixedOrInvalidProcessConfiguration`（后三者是守卫，若公开会成为探测或绕过面；保持非公开）
- 任何 Authority 消费原语、握手驱动器、提交权 lock/unlock 包装、`pthread_mutex_consistent` 包装、测试屏障控制 FD 使能器
- 官方启动器签发接口、Deployment Credential 读取接口

构建 typings 门禁与 packed consumer 测试必须把上述名单当作硬拒绝（在现有 `r5-a-r1-package-exports.test.ts` / `build-sdk.mjs` 名单上扩展，而不是替换导致覆盖下降）。

### 6.3 打包消费者可见面

`npm pack` 后的消费者只能看到 `package.json` `files` 允许的路径。实现必须：

- 继续禁止包内出现 `src/`、`journal/repair`、`canonical-resolver-registry` 等可执行内部模块；
- 允许 Canonical 模块与 official-start、原生制品出现在 tarball 中，但默认 `exports` 不得把它们变成可铸造 API；
- 不得把签名私钥、Deployment Credential、测试控制套接字辅助以可加载形式打进 release tarball；
- 对 packed consumer 运行第 8 节对抗测试：环境变量、公开 bootstrap、直接 CLI、伪造 Authority 都不得建立生产身份。

---

## 7. OpenBot 集成契约（OpenBot integration contract）

CogniWeave 不实现身份提供者，不铸造 Principal（`src/auth/principal.ts` 第 4–7、26–28 行）。本轮不得在 SDK 内复制一套 IdP 来“打通”生产装配。

### 7.1 必须由 OpenBot / 部署控制面提供的能力

| 能力 | 契约要点 | CogniWeave 侧的闭合方式 |
|---|---|---|
| OpenBot Trusted Principal Provider | 官方实现 `TrustedPrincipalProvider.resolvePrincipal`；只从受保护的 OpenBot 身份系统解析，不从请求自声明。必须可被官方启动路径在**进程内部**构造，而不是由业务调用方传入 | 替换 `createRealProductionPrincipalProvider()` 的硬失败，且仅在官方启动路径 + 线性化之后。继续经 `blessedPrincipalProviders` 守卫 |
| Authoritative Binding Query | 继续由同一装配的 Canonical Store 提供（现有 `createAuthoritativeBindingQueryFromMetadataStore`）。生产缺失或不可用 → 503，不回退 `ctx.bindings` | 保持 `canonical-scope.ts` / REST 映射。Query 必须与官方 Store 绑定（现有 `bindingQueryStores` 检查） |
| Durable Delegation Store | 官方持久实现 `DelegationAuthorizationStore.getActiveDelegation`，并必须执行 `revalidateDelegationRecord` 语义。探测查询不得返回授权记录（现有 `assertDelegationStoreValidatesRecords`） | 替换 `createRealProductionDelegationStore()` 的硬失败，同样仅官方路径。不得用 `createMemoryDelegationAuthorizationStore()` |
| Trusted Launcher identity | 启动器 real UID/GID、安装路径、写保护二进制、与 Supervisor 清单一致的身份 | 协议核验 `S` 与 `SCM_CREDENTIALS`；同一 UID 可读凭据是部署失败（第 9、11 节） |
| Deployment credential 与 verification key | 私钥仅启动器可读取；官方验证公钥安装在 Child 只读路径，应用用户不可写替换 | AUTHORITY / COMMIT 的 COSE 验签；密钥失陷超出库的完整防御范围，但公开 API 仍不得自行首次装配 |
| Authority 签发与撤销 | 启动器签发绑定 `S` 的一次性 Authority；撤销不得复活已线性化的运行进程，但必须阻止新的握手使用已撤销材料 | 一次性消费标记在共享模块；重放失败关闭 |
| Runtime assembly binding | 官方 Provider / Store / Binding Query 只进入封印生产装配，不从请求覆盖 | 现有 `REQUEST_SECURITY_OVERRIDE_KEYS` 与装配守卫保持并延伸到共享模块 |

OpenBot 集成宿主必须二者择一（ADR-BA-05，不重开）：实现同一受控启动协议，或 `exec` 官方启动器。不得有环境变量特权通道。

### 7.2 明确的集成阻塞点

在 OpenBot 官方 Provider 与 Durable Delegation Store 按上述契约交付并经独立审查接入之前：

- `createRealProductionPrincipalProvider()` 与 `createRealProductionDelegationStore()` 必须继续失败关闭；
- 即使方案 B 与 P0-01/P0-03 已经实现，真实生产装配仍可在该点 `required_service_missing` 失败；
- 这是正确行为，不得用本地默认值“临时接通”；
- 该失败若发生在线性化**之后**，不撤销事实 A，但不得对外部暴露一个缺少官方身份服务的生产 API（应保持进程拒绝服务/退出，而不是降级为注入式授权）；
- 该失败不得发生在线性化**之前**的 Store 创建之后——副作用门禁禁止为了“先连数据库再发现没有 Provider”而连接。官方路径应在需要持久化副作用之前，确认官方服务可被构造（若构造本身无副作用），或在线性化之后构造失败则不 listen、不对外暴露。

### 7.3 禁止的替代

- 调用方注入的 `principalProvider` / `delegationStore` 作为生产服务；
- `allowInjectedPrincipal` / `injectedPrincipal` / 请求头里的用户身份；
- 文件型或内存型“本地 IdP”；
- 把 simulated production 测试双用于真实 `COGNIWEAVE_RUNTIME_MODE=production` 进程。

---

## 8. 确定性测试矩阵（Deterministic test matrix）

测试必须同时断言**授权结果**与**副作用**。被拒绝的 bootstrap / CLI / 公开 API 不得创建或连接 Store，不得运行 migration，不得恢复 journal，不得暴露生产 Runtime。不得以 sleep 或随机调度作为通过条件。控制平面使用已锁定的模式：独立控制 `SOCK_SEQPACKET`、显式屏障、`SIGSTOP`/`SIGCONT`、监督者 `waitid` 后再释放等（第六轮 §16.4）。控制 FD 与故障注入助手不得在 release 构建中被识别。这些是设计级用例；本轮不添加、不运行它们。测试通过不等于实现验收（第 12 节）。

### 8.1 保留并延伸的既有设计级套件

必须保留并以方案 B 语义执行（不得降覆盖）：

- 既有实现回归：R5-A、R5-A-R1 包导出与 typings、R5-B production bootstrap、R5-B-R1 process-trust snapshot、R5-B-R2 mixed configuration——其中凡期望“环境即可建立生产身份”的用例必须在获批实现后**反转为拒绝**，凡期望“边界激活拒绝普通工厂 / mixed 不降级 / 解包助手不泄漏”的用例必须保持。
- 第六轮攻击场景 T-01～T-20。
- XT-01～XT-08，含 XT-07-A～I。
- DT-01～DT-26，含 DT-06-01～10 与 DT-06-A～J。
- 控制屏障 B0–B10（含 B8a/B8b/B8c）。

### 8.2 本轮为 P0-01 / P0-03 / 原生方案 B 边界新增的对抗用例

下列标识用于实现授权后的测试命名。每个用例都要求 fresh process，并检查失败闭四元组：无生产身份、无生产开放、无必须推迟的副作用、无泄露的生产句柄。

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| SC-R6-01 | 公开 API 试图建立生产身份 | 不经启动器，`import "@cogniweave/sdk"` 后调用 `bootstrapProductionTrustedRuntime()`；另测 `createTrustedRuntime({environment:"service"})`、`createCogniWeaveRuntime` | 拒绝；`public_api_not_production_authority` 或等价 | 无 Store/SQL/migration/journal recovery；`isProductionProcess()===false` |
| SC-R6-02 | 仅环境变量的生产启动 | 求值前设置 `COGNIWEAVE_RUNTIME_MODE=production`、非空 `COGNIWEAVE_BOOTSTRAP_AUTHORITY_ID`、`COGNIWEAVE_ENGINE_ENVIRONMENT=service`、postgres 等，然后公开 bootstrap | 拒绝建立身份。边界可激活（普通工厂拒绝）但 `productionTrustEstablished===false` | 不得 `createPgSqlClient` 成功连接到生产库；不得官方 Store |
| SC-R6-03 | 直接 CLI / bin 调用 | `bin/cogniweave.mjs serve`、`runCogniWeaveCli(["serve"])`、`tsx src/cli.ts serve` 在仅有环境声明时 | 拒绝；不得走当前第 893 行路径 | 无 listen 成功的生产服务器，无 Store 创建 |
| SC-R6-04 | 伪造 Authority | 官方路径或夹具交付错误签名 / 错误公钥可验的伪造帧 | 验证失败，`ABORTED` | 无身份，无副作用 |
| SC-R6-05 | 重放 Authority | 将上一启动实例的合法 AUTHORITY 再交给新实例或同一实例二次消费 | 拒绝；消费标记或 `S` 不匹配 | 无第二次装配 |
| SC-R6-06 | 错误 Launcher 凭据 | `SCM_CREDENTIALS` UID/GID/PID 提示或 `starttime`/`boot_id` 与 `S` 不符 | 拒绝 | 无身份 |
| SC-R6-07 | 错误 Child 凭据 | HELLO/ACK/READY 发送者不是降权后的预期 Child 实例 | 启动器拒绝，不发 COMMIT 或不解锁 | 无身份 |
| SC-R6-08 | Launcher **线程**在持有互斥量期间退出，进程仍在 | 在 B8b：只结束 `T_owner`，其它启动器线程继续；Child 已 READY | `EOWNERDEAD`（或超时）→ `ABORTED`。不得因进程级 pidfd 仍 Running 而激活 | 无身份。断言 pidfd 观察与互斥量结果被分别记录 |
| SC-R6-09 | Launcher **进程**在持有互斥量期间退出 | B8b 上 `SIGKILL` 整个启动器 | `EOWNERDEAD` 或超时 → `ABORTED` | 无身份，无副作用 |
| SC-R6-10 | `EOWNERDEAD` | 与 SC-R6-08/09、DT-06-G、XT-07-F 对齐；显式断言禁止 `pthread_mutex_consistent` 后成功 | `commit_owner_dead` | 无激活 |
| SC-R6-11 | `ENOTRECOVERABLE` | 注入 inconsistent 解锁后的加锁 | `commit_not_recoverable` | 无激活 |
| SC-R6-12 | Child 在 READY 之前退出 | 监督者确认 Child 退出后，再观察启动器是否解锁 | 启动器 `ABORTED`，不得解锁代为激活 | 无残留可复用半提交 |
| SC-R6-13 | Child 在 READY 之后、Launcher 解锁之前退出 | 同上，屏障在 READY 已发送 | 启动器不得仍解锁；无活进程持有生产身份 | 无必须推迟的副作用 |
| SC-R6-14 | Launcher 在解锁之后、Child 加锁之前退出 | 屏障 B8c | 事实 A 已立；Child 干净加锁后可写入身份 | 允许在观察之后创建官方 Store；不得因启动器随后死亡而销毁已激活路径 |
| SC-R6-15 | Child 加锁与解锁顺序 | 观察成功必须先核对 `commit_word` 再 unlock，再写身份、再创建 Store。乱序实现应使测试失败 | 只有完整顺序才允许 `isProductionProcess()===true` | Store 创建时间戳/探测必须晚于观察成功 |
| SC-R6-16 | 同一进程加载 SDK Root 与 CLI | 同一安装的 `import("@cogniweave/sdk")` 与 `import(dist/cli.js)` 或官方入口 | 共享同一份身份与槽位。官方路径激活后，两者 `isProductionProcess()` 一致；公开 bootstrap 变为附着成功 | 不得出现第二套 Store |
| SC-R6-17 | 同一进程加载两份 SDK 副本 | 不同 realpath / 嵌套 `node_modules` 各装一份 | 第二份 canary / 模块 URL 失败关闭；不得借用第一份封印状态 | 第二份无生产身份 |
| SC-R6-18 | 多个 Worker 与子进程 | Worker Threads 与 `child_process` 试图独立建立或继承 | 显式拒绝（`worker_or_subprocess_production_forbidden` 或等价）；CJS `require` 同样拒绝 | 子进程即使误继承 FD 也因 `S` / 凭据失败；不得有孙进程生产身份 |
| SC-R6-19 | 无效共享内存状态 | 错误魔数、错误版本、覆写 futex、错误 inode、`commit_word` 在未解锁时被篡改为 `RELEASED` | 失败关闭 | 无激活 |
| SC-R6-20 | FD 传递与描述符关闭 | 错误顺序、`MSG_CTRUNC`、多余 FD、提前 close/unmap、把 memfd 转交第三进程 | 失败关闭；转交不得产生第二个 Assembly | 无泄漏的可激活 FD 约定 |
| SC-R6-21 | 包 tarball 消费者对抗 | `npm pack` 安装到空白消费者：SC-R6-01～03、解包助手泄漏、禁止说明符、`process-trust.js` 存在且未被 index/cli 内联、`sideEffects` 不会去掉模块求值 | 与上表相同的拒绝/共享断言 | 消费者包内无私钥、无测试控制 FD、无 `src/` 泄漏 |

### 8.3 构建与发布门禁测试（非协议时序，但必须确定性）

- index/cli bundle 含有 `from "./process-trust.js"`（或构建约定的稳定相对说明符），且扫描证明快照实现未内联。
- `PUBLISHED_DIST_FILES`、`package.json` `files` 与实际 tarball 一致。
- typings 与运行时导出遵守 §6.2 禁名单，同时仍导出 attach-or-refuse 的 `bootstrapProductionTrustedRuntime`。
- 缺少原生模块、非 Linux、robust mutex 探测失败时，官方路径失败关闭。
- release 构建拒绝测试屏障环境变量 / 控制 FD。

---

## 9. 部署前提（Deployment prerequisites）

在下列前提缺失时，官方路径必须失败关闭，不得建立生产身份。本轮不创建或修改生产部署配置，下列内容不是切流授权。

1. **平台：** Linux 5.3+（推荐 5.4+），同一 PID 命名空间，具备 §4.10 所列原语；经验证的健壮互斥量 libc。
2. **Supervisor 清单：** 只启动写保护的官方启动器二进制；默认剥离应用侧 `NODE_OPTIONS` / `--import` / `--require` / loader preload（ADR-BA-08）。能改清单的人已位于部署控制面（第 11 节）。
3. **权限分离：** 启动器 real UID 与应用 UID 分离。Deployment Credential 与签名私钥仅启动器可读，应用用户不可读、不可写。官方验证公钥对应用只读且不可被应用替换。同一 UID 可读凭据视为错误配置，不得声称“库会防御自导自演”。
4. **能力集：** 应用用户不得持有 `CAP_SYS_ADMIN`、`CAP_SETUID`、`CAP_SETGID`。启动器不得在握手窗口改变 real UID/GID，也不得在 `sendmsg` 中指定非自身凭据。
5. **安装完整性：** 官方启动器、`dist/official-start.js`、`dist/process-trust.js`、原生 `.node`、验证公钥位于不可被应用写的路径；部署应用不可用另一副本替换 Canonical 模块以分裂状态。
6. **OpenBot 官方服务：** 第 7 节 Provider 与 Durable Delegation Store 已接入；否则真实生产装配在不削弱门禁的前提下失败关闭。
7. **网络与 listen：** 仅线性化并完成官方装配后，才绑定生产端口。
8. **可观察性：** 运维以 Child 是否真正进入生产服务为准，不以启动器是否发送过 COMMIT 为准（第六轮 §6.8）。审计不得包含密钥或连接串。

---

## 10. 回滚与失败行为（Rollback and failure behavior）

### 10.1 线性化前

任何失败（包括但不限于：缺少通道、验签失败、凭据不匹配、`poll` 非 Running、READY 验证失败、`EOWNERDEAD`、`ENOTRECOVERABLE`、超时、共享状态无法建立、不支持的平台、OpenBot 服务在允许构造的阶段不可用、Child 崩溃）必须：

- 进入 `ABORTED` 或进程级 `failed_closed`；
- 不写入生产身份；
- 销毁已准备但未开放的对象；
- 关闭并解除映射；
- 不创建/连接生产 Store，不 migration，不 journal recovery，不 listen；
- **不**把进程改写成普通非生产后再接受 `createTrustedRuntime({ principalProvider })` 这类注入。若曾 `productionRequested`，公开生产边界拒绝必须保持。

允许 Supervisor 以全新启动实例重试（新的 socketpair、`S`、nonce、`authority_id`），不得重用旧帧或旧 memfd。

### 10.2 线性化后

事实 A 不因启动器随后退出而撤销。此后的进程崩溃按普通生产进程恢复处理，不回到“未建立”以接受公开铸造。若线性化后官方装配失败（例如 OpenBot 服务构造失败），不得对外暴露生产 API，也不得静默降级为非生产注入模式；进程应保持失败闭并退出或拒绝服务。

### 10.3 产品回滚

本文件不授权生产切流。若未来某次已授权实现被部署后需要回滚：回滚单元是启动器 / SDK 安装 / Supervisor 清单的整体回退；回退版本若仍含有环境建立身份的旧逻辑，应视为不安全，不得作为“兼容回退”推荐。回滚不得通过“把失败改成非生产继续跑”来实现可用性。

没有已合并的运行时变更需要在本轮回滚：工作区相对 `eb82ed8` 只应增加本文件（以及既有未跟踪的 r1-r1 残留）。

---

## 11. 明确未解决风险（Explicit unresolved risks）

下列限制必须保持诚实。不得把它们写成已经由本文件或当前 HEAD 闭合。

1. **作为被 import 的库，Node SDK 不能鉴定公开函数的调用者，也不能保证自己在普通应用代码之前运行。** 本设计把首次装配移出公开 API 并要求官方启动路径，从而把该限制变成可辩护边界，而不是假装消失。
2. **SDK 不能完整防御信任根失陷**：启动器被替换、验证公钥或签名私钥被可写替换、Deployment Credential 泄漏给同时拥有启动权的一方、同一 UID 把机密交给应用。公开 API 在这些情况下仍不得自行首次装配。
3. **能改 Supervisor 清单或 allowlist 恶意 preload 的人已在部署控制面。** 同一子进程内的恶意代码与官方路径具有相同发送时凭据；靠 exec 边界清理，不靠 `SCM_CREDENTIALS` 区分“哪一段 JS 在发送”。
4. **能做内核级伪造 `SCM_CREDENTIALS` / `SO_PEERCRED`，或持有 `CAP_SYS_ADMIN` / `CAP_SETUID` / `CAP_SETGID` 使自己成为启动器 UID 的攻击者，超出普通应用模型。**
5. **真实 OpenBot Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项**，并且在当前源码中是硬编码 `required_service_missing`。即使启动授权在未来实现中闭合，装配仍可能因此 fail-closed。
6. **方案 C（平台启动证明）保持互补、非主控、未实现**（ADR-BA-07）。
7. **本协议绑定 Linux 同一 PID 命名空间与所列原语。** 其它平台不得声称支持。
8. **同一 UID 且应用可读 Deployment Credential 或私钥，是部署契约失败。**
9. **事实 B 不可证明。** 不得把该限制写成核心竞态尚未关闭，也不得写成已经消失。不存在 Child 侧“单次系统调用同时绑定父进程仍在运行并写入本地 `PRODUCTION_ACTIVE`”。
10. **若实现违反副作用门禁，设计无法事后收回已写出的持久化状态。** 这是实现纪律。当前 `42a387a` 已存在“先连接 Postgres 再因 Provider 缺失失败”的缺口，获批实现必须先关掉它。
11. **官方启动器与健壮互斥量的用户态发出方式是获批后的实现任务。** 若无法提供已注册 robust list 的原生辅助，必须拒绝生产建立，不得降级为 poll+CAS 或方案 A。
12. **robust-list 损坏 / 退出前 unmap 可能导致无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。** 只能超时失败关闭，不能声称比内核更强。正常崩溃 / `SIGKILL` 且 list 完好时，Child 必须按 `EOWNERDEAD` 失败关闭。
13. **进程级 pidfd 不覆盖所有者线程提前退出而进程仍存活的情况**；必须靠互斥量，而不是“pidfd 仍 Running”。该分析若在实现中被省略，会重新打开错误激活窗口。
14. **第二份 SDK 安装、Worker、子进程的拒绝依赖 canary / 模块 URL / 显式检查真正落地。** 设计不能在这些检查缺失时自动成立。
15. **本文件未经独立审查，也未获得实现授权。** 当前 HEAD 仍接受环境驱动的公开建立路径。

任何把上述限制写成“生产信任已经完全闭合于库内部”或“Bootstrap Authority 已在 `eb82ed8` 安全实现”的说明，都应在审查中被拒绝。

---

## 12. 实现验收标准（Implementation acceptance criteria）

下列标准是客观的、可被独立审计的。**测试通过 ≠ 已验收。本文件的设计批准 ≠ 实现验收。** 即便独立审查批准本设计，仍需要一次**单独的明确实现授权**；实现完成后，还需要对新的运行时 SHA 做独立只读安全审查。不得把 CI 绿、作者自检或文档提交写成验收。

I-01. 运行时提交（实现授权后的 SHA，而不是 `eb82ed8` 文档提交）不再包含从冻结环境声明到 `productionTrustEstablished = true` 的路径。`applyOfficialProductionTrustEstablishment()` 不再具备该能力，或已被移除且无等价后继对公开路径开放。源码与打包产物均可被独立阅读证实。

I-02. 在仅设置 `COGNIWEAVE_RUNTIME_MODE=production`（及任何其它环境声明、非空 authority 字符串）时：公开 `bootstrapProductionTrustedRuntime()`、`runCogniWeaveCli(["serve"])`、`bin/cogniweave.mjs` 普通调用均拒绝建立生产身份；`isProductionProcess()` 为 false；无 Store / SQL / migration / journal recovery / 生产 listen。同时，普通非官方工厂继续拒绝把该进程当作可注入的非生产。

I-03. 生产身份只出现在：官方启动路径完成 Authority 验证与消费、方案 B 线性化（启动器在 `T_owner` 上成功解锁）、以及 Child 干净观察之后。独立审查可以在源码中指出该写入点，并确认公开 API 不能到达它。

I-04. 存在原生启动器与 Child 侧 N-API（或同等原生）实现；JS 中不存在对 robust mutex 语义的模拟。`T_owner` 与进程级 `pidfd` 的分界在代码与测试中可见（SC-R6-08 与 SC-R6-09 均通过）。

I-05. `pthread_mutex_unlock` 成功是唯一线性化实现点；Child 的 lock + `commit_word` 观察不被注释、日志或测试写成第二线性化点或事实 B 的证明。`EOWNERDEAD` 路径禁止 `consistent` 后激活。

I-06. Child 对启动器 `pidfd` 的 Production Authority 观察只使用 `poll` / `ppoll`；测试证明 `waitid(P_PIDFD)` 与 `pidfd_send_signal(..., 0)` 不得作为激活依据。

I-07. 发布布局包含未被内联的 `dist/process-trust.js`；`dist/index.js` 与 `dist/cli.js` 导入同一物理文件；同一进程双入口共享身份与生产槽位；第二份副本 / Worker / 子进程 / CJS / 共享状态无法建立时 fail-closed。`package.json` `files` / `exports` / `sideEffects` 与构建门禁一致。

I-08. §6.2 禁名单在 typings、包根导出与 packed consumer 中成立；`bootstrapProductionTrustedRuntime` 仅为 attach-or-refuse。

I-09. OpenBot 硬失败路径在官方服务未接入前仍然失败关闭，且没有被内存默认或调用方注入替换。生产缺失 Principal/Binding 仍为 503，无 header / `ctx.bindings` / `delegatedActorFor` 回退。

I-10. 第 8 节要求的确定性对抗测试（含保留的 DT-06-A～J、XT-07-A～I 与新增 SC-R6-01～21）在实现授权后的测试构建中存在且可重复；每项断言授权结果与副作用。release 构建不识别控制 FD。测试绿不是本项单独成立的充分条件，还必须有独立审查阅读测试是否真的覆盖了屏障，而不是 sleep。

I-11. 不支持的平台与探测失败走失败关闭，无静默降级。

I-12. 独立只读安全审查针对**新的运行时 SHA** 出具结论。审查对象不包括把本文或第六轮文档提交误认为运行时闭合。PR #2 不得仅因本文提交而被合并为“已实现 Bootstrap Authority”。

在 I-01～I-12 全部被独立审查确认之前，不得声称实现验收，不得批准生产切流，不得开始 CW-09-03。

---

## 13. 本文不声称的事项

- 不声称当前 HEAD `eb82ed8` 或运行时 tip `42a387a` 已关闭 P0-01、P0-02 或 P0-03。
- 不声称第六轮或更早轮次已经获批，也不声称部分通过项构成整体批准。
- 不声称本文 PENDING INDEPENDENT REVIEW 的提交等于 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。
- 不声称存在 CI 证据支持本轮实现——本轮没有实现，也没有新的可独立核实的运行时 CI。
- 不声称 JavaScript 原子、Promise、本地 mutex 或 `pidfd poll` 等价于方案 B。
- 不声称事实 B 可证明，或不声称 robust list 损坏时仍有比超时更强的保证。

---

## 14. 结论

本文件把已锁定的 Bootstrap Authority 设计映射到 `42a387a` 的具体缺口，并给出获批后方可实施的源码变更、原生边界、导出允许清单、OpenBot 契约、确定性测试与验收标准。

当前树中，公开 `bootstrapProductionTrustedRuntime()` 仍会调用 `applyOfficialProductionTrustEstablishment()` 并把 `productionTrustEstablished` 置为 `true`；这不得保留为生产信任路径。方案 B 必须由原生代码实现。双 bundle 必须共享一份未被内联的 Canonical Process Trust Module，且进程级生产槽位不得继续分裂。OpenBot 官方服务在接入前必须继续作为显式阻塞点。

最终状态：SEVENTH-ROUND SOURCE-CODE GAP CLOSURE DESIGN SUBMITTED — PENDING INDEPENDENT REVIEW

下一阶段实现需要在独立审查本交付物之后，另行给出明确授权。

