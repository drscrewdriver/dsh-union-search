/**
 * src/egress-tiers.ts — 出口分层里**与运行时无关**的纯逻辑（0.39.0-rc.5 / Phase H）。
 *
 * 为什么单独一个模块：这段逻辑要同时被宿主侧（诊断/单测）和 client 面板（警告渲染）用，
 * 但它不能住在 `engines/common.ts`（那里拖着 node 侧依赖，client 半是独立 web bundle），
 * 也不该只住在面板里（面板产物是单文件 ModuleLoader，测试拿不到它的导出）。
 * 放在这里两端都能 import，且**只有纯函数、没有 IO**。
 *
 * 本模块不含任何引擎清单的真相：清单由调用方传入（host 传 NEVER_PROXY_BROWSER_ENGINES，
 * client 传面板自带的 EGRESS_BROWSER_HARD_GATE）——两份清单本来就是靠
 * `test/proxy-panel-audit.test.mjs` 对拍钉死的，这里不再复制第三份。
 */

/**
 * 「硬闸引擎被显式标成 proxy」的冲突检查（Phase H / task_H.3）。
 *
 * 为什么需要它：硬闸引擎在面板上是不给控件的（只写「硬闸」两个字），但配置可能来自
 * 手改文件、旧版继承、或另一个工具的写入。那时面板显示「直连」、实际也是直连，
 * 看上去一切正常——只有这条警告能把「你配了，但它永远不会生效」说出来。
 *
 * 判据（严格）：**存在生效中的代理候选** 且 该硬闸引擎在 `browserEgress` 里显式写成 proxy。
 * 两个条件缺一不报：
 *   · 没有候选时写了 proxy 也不影响任何请求（出口本来就没出口）；
 *   · 没写 proxy 时当然没有冲突。宁可漏报噪音，也不要在每次打开面板时都弹一句废话。
 *
 * @param input.candidates  生效中的代理候选（字符串或带 raw 的对象；空串视为无）
 * @param input.browserEgress 用户显式的出口表（键/值都按 trim+小写归一化）
 * @param input.mustDirect  硬闸名单，缺省空数组（调用方必须显式给，避免默认值漂移）
 * @returns 冲突引擎 id 列表（保持 mustDirect 的顺序）；空数组 = 无冲突
 */
export function egressConflictWarnings(input: {
  candidates?: ReadonlyArray<{ raw?: string; display?: string } | string>
  browserEgress?: Record<string, string> | null
  mustDirect?: readonly string[]
}): string[] {
  const table = input.browserEgress && typeof input.browserEgress === "object" ? input.browserEgress : {}
  const mustDirect = Array.isArray(input.mustDirect) ? input.mustDirect : []
  const hasCandidate = (Array.isArray(input.candidates) ? input.candidates : []).some((entry) => {
    const raw = typeof entry === "string" ? entry : String(entry?.raw ?? entry?.display ?? "")
    return raw.trim() !== ""
  })
  if (!hasCandidate) return []
  const out: string[] = []
  for (const id of mustDirect) {
    const wanted = String(id ?? "").trim().toLowerCase()
    if (wanted === "") continue;
    // 键归一化后精确匹配：不做 `_browser` 后缀推断（那会把「写错名字」变成「静默作用到另一个引擎」）。
    for (const key of Object.keys(table)) {
      if (key.trim().toLowerCase() !== wanted) continue
      if (String(table[key] ?? "").trim().toLowerCase() === "proxy") out.push(id)
      break
    }
  }
  return out
}
