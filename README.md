<div align="center">

# 落点 · Luodian

**先把想法写下来，再决定它该走多远。**

面向个人与可信局域网的 AI 需求澄清与提示词工程工作台——把零散念头拆解为「已确认事实、未证假设、技术委派与核心缺口」，克制追问真正改变结果的决策，最终收敛为可直接交付执行的高质量提示词。

[![Version](https://img.shields.io/badge/version-2.0.1-f49ab4?style=flat-square)](./package.json)
[![Next.js](https://img.shields.io/badge/Next.js-15.5-071824?style=flat-square)](./package.json)
[![Node.js](https://img.shields.io/badge/Node.js-22%20%7C%20node%3Asqlite-173a43?style=flat-square)](./Dockerfile)
[![Docker](https://img.shields.io/badge/Docker-Compose%20Ready-1d8fb8?style=flat-square)](./compose.yml)
[![License](https://img.shields.io/badge/License-MIT-c1e6d2?style=flat-square)](./LICENSE)

</div>

---

## 为什么做「落点」？

日常使用 AI 时，最大的成本往往不是模型不够强，而是**在问题还没想清楚时就把模糊想法直接丢给了模型**——AI 会顺着猜、替你做隐蔽假设、把未确认猜想当成既定事实写进方案，最后产出一堆看似完整却偏离意图的结果。

| 传统直接提问 | 先经过「落点」收口 |
| :--- | :--- |
| 把半句话直接丢给模型，模型自行脑补关键前提 | 严格隔离**已确认事实**、**当前假设**与**待定决策** |
| 一次抛出十几个技术与业务混杂的反问，回答体验割裂 | 技术细节自动分流给目标 AI，**每轮只问一个**真正改变方向的问题 |
| 历史追问、上下文和个人偏好散落在不同对话窗口 | 全程沉淀**个人规则档案**、**多轮追问记录**、**分析快照**与**提示词版本** |
| 必须答完所有细枝末节才能往下走，容易卡死 | 支持**手动委派**与二次确认后的**强制收口**，未确认项自动标记保守默认值 |

---

## 界面预览

![首页三列看板](./assets/preview-home.png)

![想法澄清工作台](./assets/preview-detail.png)

---

## 核心工作流

```mermaid
flowchart LR
    A["1. 记录原始想法<br/>(选定目标场景)"] --> B["2. 绑定 AI 通道<br/>(普通 API / Token Plan)"]
    B --> C["3. 拆解需求简报 v2<br/>事实 · 假设 · 范围 · 验收"]
    C --> D{"4. 存在影响意图的<br/>关键缺口？"}
    D -- "技术实现细节" --> E["自动列入<br/>目标 AI 自行研究/决策"]
    D -- "用户核心决策" --> F["每轮只问 1 个关键问题<br/>附带提问原因"]
    F --> G["回答并继续"] --> C
    F --> H["交给目标 AI"] --> C
    D -- "信息完整" --> I["5. 正常收口生成提示词"]
    F -. "急需推进 / 暂不细究" .-> J["二次确认强制收口<br/>开放决策采用保守默认值"]
    I --> K["一键复制 / Markdown & JSON 导出"]
    J --> K
```

---

## 核心特性

### 1. 结构化需求简报与技术问题分流
- 输出完整的 v2 需求简报：涵盖目标、背景、受众、交付物、范围内/外边界、优先级、偏好、已知事实、当前假设、约束、风险、矛盾点与验收标准。
- **意图与技术分离**：路径、工具选型、依赖版本、API 细节、部署命令等可由目标 AI 自行查证的事项，会自动归入「目标 AI 自行研究 / 决策」列表，不拿琐碎技术问题打扰你。
- **创意隔离**：AI 额外发散的延伸点子只进「可选延伸」，默认**不写入**最终提示词，仅在你主动勾选时才纳入。

### 2. 克制追问、委派与可控收口
- 每轮只聚焦**一个**真正影响结果的关键问题，并明确给出「为什么问」的判断依据。
- 面对当前问题，你可以选择**回答并继续**、**交给目标 AI 自行决定**，或在信息尚不完整时通过二次确认执行**强制收口**——强制收口会把未决项显式记为「开放决策」，要求目标 AI 采用可逆、保守的默认值。

### 3. 双 AI 槽位与协议兼容层
- 支持同时保存**普通 API 计量**（`metered`）与 **Token Plan / Coding Plan**（`plan`）两组独立配置；两组均可用时，新想法首次分析前自主选定并绑定通道，后续追问与提示词打磨全程沿用同一通道，避免中途漂移。
- 内置协议自动识别（覆盖标准 OpenAI-compatible、`Xiaomi MiMo Token Plan`、`LongCat` 等）与高级兼容覆盖：可单独配置鉴权头（`Authorization Bearer` / `api-key` / `x-api-key`）、输出上限字段（`max_tokens` / `max_completion_tokens`）、JSON mode 与 `thinking` 开关。
- 全程显式采用非流式 JSON 请求（`stream: false`），连接测试严格校验结构化返回 `{"ok":true}`，结构化输出使用 Zod 校验并支持一次自动修复，拒绝空响应与误返回的 SSE 流。

### 4. 个人规则档案与全生命周期沉淀
- 维护专属**个人规则档案**（原则、表达偏好、固定限制、不要做什么、默认背景），自动注入每一次分析流程。
- 首页采用三列看板（待分析 / 补缺口 / 已有提示词）分组推进；已归档想法独立收拢在「已归档」分页，支持只读回溯、单条或批量删除；全量记录支持 **Markdown** 与 **JSON v2** 一键导出。

### 5. 轻量零外部依赖与可靠数据边界
- **零外部数据库服务**：基于 Node.js 22 原生 `node:sqlite`（开启 WAL 模式与锁等待超时），配合 Next.js 15 `standalone` 构建产物，单容器即可稳定运行。
- **并发与状态保护**：工作流写入事务内置乐观并发校验（并发冲突返回 `409`）与归档只读守卫，防止在途请求覆盖已保存的回答、绑定通道或归档状态。
- **凭据与访问隔离**：访问密码采用 `bcrypt` 不可逆哈希；API Key 使用 `AES-256-GCM` 加密落盘，密钥文件保存于独立持久化卷内且网页绝不回显明文。

---

## 内置提示词目标

创建想法或最终收口时，可随时切换 5 类执行目标，生成对应执行约束与输出格式要求：

| 目标类型 | 适用场景 | 重点约束方向 |
| :--- | :--- | :--- |
| **通用对话** (`general`) | 日常梳理、方案讨论、复杂问答 | 先复述理解再结构化作答，严禁把未确认内容当事实 |
| **Codex / 代码执行** (`coding`) | 需求开发、Bug 修复、重构上线 | 先查现有代码与运行边界，明确改动文件、验证命令与回滚路径 |
| **深度研究** (`research`) | 技术调研、架构选型、竞品对比 | 区分事实、推测与未知，要求可核验一手来源与证据强度 |
| **内容创作** (`creative`) | 文案、教程、设计说明、策划稿 | 保留原始意图与语气边界，先确认受众、形式与长度及自检标准 |
| **决策分析** (`decision`) | 方案取舍、买与租、排期与风险评估 | 列出目标、选项、取舍、风险与判断依据，给出可逆下一步 |

---

## 快速开始（Docker Compose）

### 环境要求

- Debian / Linux（或本机 macOS）已安装 **Docker Engine** 与 **Docker Compose plugin**（`docker compose`）
- 至少一组可用的 OpenAI 兼容 Chat Completions 接口地址、模型名称与 API Key

> 服务器**无需预装 Node.js 或 npm**，镜像会在 Docker 多阶段构建阶段完成依赖安装与生产编译。

### 1. 获取代码并启动

```bash
git clone https://github.com/ohbaby30/luodian.git
cd luodian
docker compose config
docker compose up -d --build
```

### 2. 检查服务状态

```bash
docker compose ps
curl http://127.0.0.1:3088/api/health
```

看到 `{"ok":true,"service":"luodian"}` 后，在局域网浏览器访问：

```text
http://<服务器局域网IP>:3088
```

### 3. 首次初始化

首次打开网页将进入引导初始化：
1. 设置**落点访问密码**（至少 8 位）。
2. 填写至少一组 AI 接口配置（**普通 API 计量**或 **Token Plan / Coding Plan**，也可两组同时填写）。
3. API Key 在网页中填写原始值即可，**无需手动拼接 `Bearer`**。

### 自定义端口

默认映射宿主机 `3088` 端口；若端口已被占用，可通过 `LUODIAN_PORT` 环境变量覆盖：

```bash
LUODIAN_PORT=8088 docker compose up -d --build
```

---

## 日常更新与升级指南

### 常规查看与拉取更新

```bash
docker compose ps
docker compose logs -f --tail=200 luodian
git pull --ff-only
docker compose build --no-cache luodian
docker compose up -d --force-recreate luodian
```

### 旧部署无损升级提示

> [!IMPORTANT]
> 新版 `compose.yml` 已在顶层固定 `name: luodian`（用于兼容非英文路径等目录名）。如果你**此前在服务器上已经运行着旧版容器**，升级前请先执行 `docker compose ls` 确认原项目名：
> - **原项目名就是 `luodian`**：直接执行上面的 `build --no-cache` 与 `up -d --force-recreate` 即可。
> - **原项目名不是 `luodian`（例如旧目录名）**：直接 `up -d` 会尝试新建第二个容器并引发 `3088` 端口冲突，请任选其一：
>   1. 沿用原项目名重建：`docker compose -p <原项目名> build --no-cache luodian && docker compose -p <原项目名> up -d --force-recreate luodian`
>   2. 先无损停掉旧项目再切回 `luodian`：`docker compose -p <原项目名> down`（**切勿加 `-v`**，保留 `luodian_data` 数据卷），再执行 `docker compose build --no-cache luodian && docker compose up -d --force-recreate luodian`。

---

## 停止运行与数据边界

- **暂时停止容器**（保留容器与数据）：`docker compose stop`
- **停止并移除容器和网络**（保留持久化卷 `luodian_data`）：`docker compose down`
- **彻底销毁全部数据**（不可恢复）：

> [!CAUTION]
> 以下命令会永久删除名为 `luodian_data` 的 Docker 数据卷——包含 SQLite 数据库、所有想法记录、问答历史、分析快照、提示词版本、个人规则以及解密 API Key 所需的 `.luodian-key` 密钥文件。**执行前务必完成独立备份并再次确认：**
> ```bash
> docker compose down -v
> ```

### 使用与安全边界说明

- 本项目定位为**单用户、可信局域网**自托管工具，不提供多用户注册、账号隔离、公网防爆破限流、内置 HTTPS 或反向代理。
- **请勿将 `3088` 端口直接暴露到公网**；如确需远程访问，请置于内网 VPN（如 WireGuard / Tailscale）或带鉴权的 HTTPS 反向代理之后，并视情况将 Compose 中的 `COOKIE_SECURE` 调整为 `"true"`。
- 备份数据时，请同时备份 `luodian_data` 卷中的 `luodian.sqlite` 与 `.luodian-key`；缺少密钥文件将无法解密已保存的 API Key。

---

## 故障排查

- **`docker compose config` 报错**：确认当前位于含 `compose.yml` 的代码根目录，且已安装 Docker Compose v2 插件（`docker compose`）。
- **更新后页面仍是旧版**：使用 `docker compose build --no-cache luodian && docker compose up -d --force-recreate luodian` 重建镜像，并强制刷新浏览器缓存。
- **本机 `curl` 正常但局域网设备打不开**：检查服务器防火墙是否放行 `3088`（或自定义的 `LUODIAN_PORT`），并确认浏览器访问的是服务器局域网 IP。
- **AI 连接测试报错**：确认 Base URL 为 OpenAI 兼容基础地址（自动补齐 `/chat/completions`）；若为第三方 Token/Coding Plan，展开「高级兼容设置」核对鉴权头与 `max_completion_tokens` / `thinking` 选项。

---

## 技术栈

- **前端与全栈框架**：Next.js 15（App Router & Standalone Output）、React 19、TypeScript、Tailwind CSS
- **校验与安全**：Zod 4、bcryptjs、Node.js `crypto`（AES-256-GCM & HMAC-SHA256）
- **存储与运行**：Node.js 22 内置 `node:sqlite`、Docker / Docker Compose

## 开源许可

本项目基于 [MIT License](./LICENSE) 开源。
