# 垂直槽摸底报告 (verticals-probe)

> 生成方式：`node bin/probe-verticals.mjs --write`（读 `lib/index.js`，真实网络）。查询词：`DeepSeek Harness`，HTTP 超时 12000ms。
> 三态：✅ ok（≥minRows）/ ⚠️ degraded（>0 且 <minRows）/ ⛔ blocked（0 行或抛错/超时/未导出）。浏览器格不发请求，只读 `SLOT_SERP` 元数据。
>
> 读表须知：HTTP 档的 blocked 需区分两类——(a) 设计性 blocked：so_51cto（代码主动抛 blocked，反爬壳）等，属预期；(b) 环境性 blocked：fetch failed / aborted / 0 rows 多因本机出口未挂对应代理（wikipedia、googlenews 需 global 代理，见 DEFAULT_EGRESS）或外网抖动，非代码缺陷。探针传空 cfg（无代理），故 global 档在此环境普遍 blocked 属正常；在正确 egress 的重试下应转 ok。

## HTTP 垂直档（真实请求）

| 引擎 | 槽 | 状态 | 行数 | 首条真链样本 | 备注 |
|---|---|---|---|---|---|
| `so360` | web | ✅ ok | 5 | DeepSeek Harness |共探智能上限 → https://www.deepseek.com/harness/ | ≥ minRows 1 |
| `so360-news` | news | ✅ ok | 5 | 法律场景实测,智合AI跑赢 DeepSeek 官方 Harness → https://news.zol.com.cn/1278/12789632.html | ≥ minRows 5 |
| `so360-baike` | baike | ✅ ok | 5 | 方浩明_360百科 → https://baike.so.com/doc/30562644-32450128.html | ≥ minRows 3 |
| `so360-image` | image | ⚠️ degraded | 1 | 实测DeepSeek Harness:梁文锋把智能体拼成乐高 → https://finance.sina.com.cn/tech/roll/2026-08-16/doc-ininnqp | < minRows 8 |
| `googlenews` | news | ⛔ blocked | 0 | — | aborted |
| `bilibili` | video | ⚠️ degraded | 5 | 【无需Root】 Deepseek Harness 手机版零基础安装教程＋功能简 → https://www.bilibili.com/video/av117502067672826 | < minRows 8 |
| `sogou-video` | video | ⛔ blocked | 0 | — | sogou-video returned 0 rows (below minRows 8) |
| `wikipedia` | wiki | ⛔ blocked | 0 | — | fetch failed |
| `stackoverflow` | dev | ⛔ blocked | 0 | — | stackoverflow returned 0 rows (below minRows 5) |
| `csdn` | dev | ✅ ok | 5 | DeepSeek-Harness桌面版一键安装包DeepSeek-Harness → https://download.csdn.net/download/FL1623863129/90010595?biz | ≥ minRows 5 |
| `so_51cto` | dev | ⛔ blocked | 0 | — | so_51cto is blocked: so.51cto.com serves an anti-bot shell (_0x obfuscation + EO_Bot_Ssid cookie gate). Registered as a  |

## 浏览器槽矩阵（SLOT_SERP 元数据，不发请求）

| provider | 槽 | 状态 | buildUrl | 选择器 | 依据 |
|---|---|---|---|---|---|
| baidu | news | ⛔ blocked | 无 | 无（门禁） | headless 真机 news 落滑块墙（bioc-static/ds_svcp）；G1 未过人工验证码 → 只记墙特征，不写选择器（findings §1.1） |
| baidu | baike | ❓ pending | 有 | 无（门禁） | 词条直达入口已知，但 MARK_MODULE 段落抽取器未真机 E1 复核 → 待 G2 类补探后写选择器（findings §1.2） |
| baidu | image | ❓ pending | 有 | 无（门禁） | 32 卡容器已知（cos-masonry），但真链是 detail 页 objURL 双重编码，G2 未定稿 → 不写选择器（findings §1.3） |
| baidu | video | ⛔ blocked | 无 | 无（门禁） | headless 真机 video 落滑块墙；G1 未过 → 只记墙特征（findings §1.4） |
| sogou | news | ⛔ blocked | 无 | 无（门禁） | 搜狗 news 入口需过 /captcha/?antip=（G5 未做）→ blocked（findings §1.1） |
| sogou | baike | ⛔ blocked | 无 | 无（门禁） | 搜狗百科五个检索入口全 404（G3/§5.6 已验，task_0.6）→ blocked，等真人复核 |
| sogou | image | ⛔ blocked | 无 | 无（门禁） | 搜狗图片带 Referer+Cookie 仍 forbid（G4/§5.7，task_0.7）→ blocked |
| sogou | video | 🔗 covered-by-http | 无 | 无（门禁） | 列表结构 E1 且 /vc/np 小写 base32 可解真链（G6 消解）→ 已做成 HTTP 档 sogou-video，无需浏览器档 |
| so360 | video | ⛔ blocked | 有 | 无（门禁） | 直连 res-list 7 块全官方站/下载/广告（§5.5，task_0.10）；G7 未定 tv.360kan 落点 → 入口已知但结果卡容器未知，禁写选择器 |
| google | image | ❓ pending | 有 | 无（门禁） | udm=2 参数已知，但出口 IP 被判异常（/sorry），DOM 未抓（G8）→ 不写选择器；不入主线（spec 决策） |
| google | video | ❓ pending | 有 | 无（门禁） | udm=vids 参数已知（不复用 udm=14），DOM 未真机验证（G8）→ 不写选择器 |
| google | shorts | ❓ pending | 有 | 无（门禁） | 短视频独立 tab udm=39（与 udm=vids 不同构），DOM 未抓（G8）→ 不写选择器 |

## 复现

```bash
pnpm run build
node bin/probe-verticals.mjs --write
```
