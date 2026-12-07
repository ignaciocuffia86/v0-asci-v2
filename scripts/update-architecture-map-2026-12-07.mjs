/**
 * Actualiza docs/architecture-map.json con lo que entró entre el 24-ago-2026
 * (commit 1a7ee0c, última vez que se tocó el mapa) y el 07-dic-2026, revisando
 * commit por commit CONTRA EL CÓDIGO de hoy, no contra los mensajes.
 *
 * Son 75 commits (sin merges): la mayoría del 24 al 27-ago, uno el 08-sep
 * (#154, pausa del barrido de dominios) y uno el 26-nov (#165, landing). El mapa
 * quedó congelado tres meses y medio y en ese tiempo:
 *
 *   - apareció un CUARTO servidor MCP (admin, #136-#143) y el estándar pasó de 37
 *     a 45 tools al mudarse a una registración única (lib/v3/mcp-server-tools.ts);
 *   - entró el circuito de ejecución directa sobre listas: screening, cotización
 *     con batchPlanHash, lote, export y resumen de costo (#124, #138, #140, #144);
 *   - Apollo ganó un cron de enrichment de organizaciones (vivo, cada 10 min), un
 *     barrido de dominio por nombre (construido en #151 y pausado en #154), el
 *     pedido de teléfonos por MCP (#150) y el camino v3 en el webhook (#148);
 *   - la identidad de contactos pasó a una tabla propia con fusión reversible
 *     (capa 2) y las señales se canonizan por (diccionario, persona) (capa 1);
 *   - se midió el gasto de Apify por corrida (#142).
 *
 * Además se re-verificaron TODOS los hallazgos abiertos. Ninguno se cerró;
 * OPT-05 y OPT-06 empeoraron, OPT-07 avanzó a medias, y DEAD-12 estaba mal
 * descripto. Se suman hallazgos nuevos encontrados al revisar: el cron
 * sync-users no puede correr (OPT-17), huecos en la contabilidad de gasto
 * (OPT-18), teléfonos 'pending' que no vencen (OPT-19) y lib/apollo/usage-stats.ts
 * sin callers (DEAD-17).
 *
 * Por SCRIPT y no a mano por la razón de siempre: ~4.000 líneas de JSON y una
 * edición de texto ya absorbió `edges` dentro de `nodes` una vez.
 *
 * Idempotente: correrlo dos veces deja el mismo resultado byte a byte.
 *
 * Correr:  node scripts/update-architecture-map-2026-12-07.mjs
 *          node scripts/build-architecture-map.mjs
 */
import { readFileSync, writeFileSync } from "node:fs"

const PATH = "docs/architecture-map.json"
const j = JSON.parse(readFileSync(PATH, "utf8"))
const before = {
  nodes: j.nodes.length,
  edges: j.edges.length,
  flows: j.flows.length,
  cps: j.contactPoints.length,
  opts: j.optimizations.length,
  dead: j.deadCode.length,
}

const node = (id) => {
  const n = j.nodes.find((x) => x.id === id)
  if (!n) throw new Error(`Nodo inexistente: ${id}`)
  return n
}
const opt = (id) => {
  const o = j.optimizations.find((x) => x.id === id)
  if (!o) throw new Error(`Optimizacion inexistente: ${id}`)
  return o
}
const dead = (id) => {
  const d = j.deadCode.find((x) => x.id === id)
  if (!d) throw new Error(`DeadCode inexistente: ${id}`)
  return d
}
const flow = (id) => {
  const f = j.flows.find((x) => x.id === id)
  if (!f) throw new Error(`Flujo inexistente: ${id}`)
  return f
}
/** Inserta un nodo despues de otro, sin duplicar si ya existe. */
const addNodeAfter = (afterId, n) => {
  if (j.nodes.some((x) => x.id === n.id)) {
    Object.assign(node(n.id), n)
    return
  }
  const at = j.nodes.findIndex((x) => x.id === afterId)
  if (at < 0) throw new Error(`addNodeAfter: ancla inexistente ${afterId}`)
  j.nodes.splice(at + 1, 0, n)
}
const addEdge = (e) => {
  const existing = j.edges.find((x) => x.id === e.id)
  if (existing) Object.assign(existing, e)
  else j.edges.push(e)
}
const addFlow = (f) => {
  const at = j.flows.findIndex((x) => x.id === f.id)
  if (at >= 0) j.flows[at] = f
  else j.flows.push(f)
}
const addContactPoint = (c) => {
  const at = j.contactPoints.findIndex((x) => x.id === c.id)
  if (at >= 0) j.contactPoints[at] = c
  else j.contactPoints.push(c)
}
const addOpt = (o) => {
  const at = j.optimizations.findIndex((x) => x.id === o.id)
  if (at >= 0) j.optimizations[at] = o
  else j.optimizations.push(o)
}
const addDead = (d) => {
  const at = j.deadCode.findIndex((x) => x.id === d.id)
  if (at >= 0) j.deadCode[at] = d
  else j.deadCode.push(d)
}
/** Agrega archivos a un nodo sin duplicar. */
const addFiles = (id, files) => {
  const n = node(id)
  n.files = [...new Set([...(n.files ?? []), ...files])]
}

// ═══════════════════════════════════════════════════════════════════════════
// meta — stats medidas el 07-dic-2026 con los comandos de la rutina
// ═══════════════════════════════════════════════════════════════════════════
j.meta.generatedAt = "2026-12-07"
j.meta.summary =
  "Monorepo Next.js único donde conviven ASCI v2 (producción, schema public) y ASCI v3 (multitenant, schema v3) sobre la MISMA base Supabase. El aislamiento es por schema, no por proyecto ni por base. " +
  "Actualización 2026-12-07: repaso de los 75 commits que entraron desde el 24-ago (casi todos del 24 al 27-ago, más #154 el 08-sep y #165 el 26-nov), verificados contra el código de hoy. Lo que cambió, por orden de peso: " +
  "(1) CUATRO SERVIDORES MCP y 56 tools: el estándar y el nuevo ADMIN comparten UNA registración de 45 tools (lib/v3/mcp-server-tools.ts, createV3McpHandler); admin sólo difiere en las descripciones y en exigir una credencial 'unrestricted' (scope admin:unrestricted o OAuth de superadmin en el workspace ASCI_ADMIN_WORKSPACE_ID), que apaga cupos de plan. Explore (8) y Perfiles (3) siguen con su andamiaje propio. " +
  "(2) EJECUCIÓN DIRECTA SOBRE LISTAS: screen_account_list -> estimate_batch (batchPlanHash, que ahora también autoriza créditos de Apollo) -> create_batch_job -> create_export (xlsx/csv en Storage) -> get_cost_summary. Seis tablas nuevas en v3 lo sostienen. " +
  "(3) APOLLO: cron v3-apollo-org-enrichment vivo cada 10 min drenando una cola sembrada a mano (v3.apollo_company_enrichment) y escribiendo 14 columnas apollo_* en public.companies; barrido de dominio por nombre CONSTRUIDO y PAUSADO (#154, fuera de vercel.json); teléfonos pedidos por MCP que vuelven por el webhook al camino v3. " +
  "(4) IDENTIDAD: public.contact_identities y fusión reversible de contactos (v3.contact_merges); señales canónicas por (diccionario, persona) en lib/shared/. " +
  "(5) Hallazgos: ninguno abierto se cerró; cron_executions creció a ~2,1M filas, los createClient crudos volvieron a subir con los crons de Apollo, y el cron sync-users no puede ejecutarse (sólo exporta POST y espera un header que Vercel no manda)."
j.meta.stats = {
  tsFiles: 490,
  apiRoutes: 58,
  pages: 50,
  crons: 13,
  sqlScripts: 268,
  migrations: 49,
  tablesPublic: 58,
  tablesV3: 68,
  mcpServers: 4,
  mcpTools: 56,
}

// ═══════════════════════════════════════════════════════════════════════════
// MCP: cuarto servidor (admin) y registración única — #136, #138, #139, #143, #147
// ═══════════════════════════════════════════════════════════════════════════
const mcpStd = node("api_mcp_server")
mcpStd.label = "MCP estándar (45 tools)"
mcpStd.desc =
  "El PRIMERO de los servidores MCP y el único (junto con admin) que conversa con las señales ya interpretadas por el diccionario. Desde el 26-ago (#139) la ruta tiene 33 líneas: delega TODO en createV3McpHandler({profile:'standard'}) de lib/v3/mcp-server-tools.ts, que registra las 45 tools una sola vez, las envuelve con auditoría y cuota (withToolAudit) y monta transporte y auth. Scope base companies:read / signals:read / accounts:read."
mcpStd.files = ["app/api/v3/mcp/server/[transport]/route.ts", "lib/v3/mcp-server-tools.ts"]
mcpStd.risk =
  "Los conteos de tools escritos a mano ya no coinciden: comentarios en mcp-server-tools.ts y en las rutas server/admin dicen 44 (son 45: request_contact_phones entró después), mcp-export.ts dice 50 y docs/mcp-inventario-y-perfiles.md dice 54 en total y 39 en asci-v3 (son 56 y 45). Medido con perl sobre `.tool(\\s*\"nombre\"`, que agarra las llamadas partidas en varias líneas."
mcpStd.notes =
  "Tools sumadas desde el 24-ago en la registración compartida: screen_account_list, estimate_batch, create_batch_job, get_batch_job, create_export, get_cost_summary, build_evidence_icebreaker y request_contact_phones. Del 21-ago sigue vigente: get_company_signal_summary con detail 'compact'/'full' y get_company_profile con firmographics donde null significa 'no lo sabemos'."

addNodeAfter("api_mcp_server", {
  id: "api_mcp_admin",
  label: "MCP admin (45 tools, unrestricted)",
  zone: "v3",
  layer: 2,
  kind: "mcp",
  desc: "Cuarto servidor MCP (asci-v3-admin), entró el 26-ago (#136 flag, #139 server, #143 conector de claude.ai). Son las MISMAS 45 tools del estándar, por la misma createV3McpHandler({profile:'admin'}): no se agrega ni se quita ninguna. Difiere en dos cosas: (1) el texto de instructions y 9 ADMIN_DESCRIPTION_RULES que reescriben descripciones vía un Proxy sobre server.tool —por ejemplo, el perfil admin deja de pedir cotización y lugares del plan (#147)—; (2) RECHAZA con 401 toda credencial que no sea unrestricted.",
  files: ["app/api/v3/mcp/admin/[transport]/route.ts", "lib/v3/admin-workspace.ts", "lib/v3/mcp-key-scopes.ts"],
  risk: "unrestricted apaga cupos de seguimiento, de research y de enrichment y el enforcement de lugares en estimate/batch. Lo habilitan dos caminos: API key con scope admin:unrestricted, u OAuth de un superadmin global sobre el workspace de ASCI_ADMIN_WORKSPACE_ID. Las reglas de descripción son match de texto: el test de tests/unit/shared/mcp-admin-profile.test.ts prueba el Proxy con reglas de juguete, no que las 9 reales sigan aplicando (según lectura del test; no se corrió).",
  notes: "Es la excepción DECLARADA a los cupos: el gasto que no se limita se muestra aparte (sharedSpend en get_cost_summary).",
})
addEdge({ id: "e189", from: "ext_mcp_client", to: "api_mcp_admin", kind: "call", label: "tool call (admin:unrestricted)" })
addEdge({ id: "e190", from: "api_mcp_admin", to: "svc_v3_mcp_auth", kind: "call", label: "exige unrestricted" })
addEdge({ id: "e191", from: "api_mcp_admin", to: "svc_v3_mcp_tools", kind: "call", label: "mismas 45 tools" })

const mcpAuth = node("svc_v3_mcp_auth")
mcpAuth.desc =
  "OAuth, API keys y resolución de acceso/plan por request, para los CUATRO servidores MCP. Tipos de key: standard, explore:read, profiles:read y admin (standard + admin:unrestricted); keyTypeFromScopes los resuelve en ese orden de precedencia (admin primero). effectiveApiKeyScopes expande las keys legacy 'read'/'write' (sin eso, la key standard no alcanzaba nueve tools de su propio MCP: fix del 24-ago)."
addFiles("svc_v3_mcp_auth", ["lib/v3/mcp-key-scopes.ts", "lib/v3/admin-workspace.ts"])

const mcpTools = node("svc_v3_mcp_tools")
mcpTools.desc =
  "Registración única de las 45 tools del MCP estándar/admin (registerV3Tools + createV3McpHandler) e implementación de lectura, ciclo de vida de cuenta, circuito client-assisted y, desde el 24-ago, el circuito de ejecución directa sobre listas (screening, cotización, lote, export, costo) y el pedido de teléfonos."
addFiles("svc_v3_mcp_tools", ["lib/v3/mcp-server-tools.ts"])

const fTool = flow("f_mcp_tool")
fTool.trigger = "Un agente IA invoca una de las 45 tools del servidor estándar o admin"
fTool.desc =
  "Todo pasa por createV3McpHandler: un proxy sobre server.tool instrumenta auditoría y cuota sin perder tipado. El mismo camino sirve al servidor admin, que además exige credencial unrestricted. mcp_request_logs es a la vez auditoría y contador de rate limit."

// ═══════════════════════════════════════════════════════════════════════════
// Ejecución directa sobre listas — #124, #138, #140, #141, #144, #145, #146
// ═══════════════════════════════════════════════════════════════════════════
addNodeAfter("svc_v3_mcp_tools", {
  id: "svc_v3_screening",
  label: "Screening de listas",
  zone: "v3",
  layer: 3,
  kind: "service",
  desc: "screen_account_list: concilia una lista del cliente (hasta 100 nombres) contra el catálogo y los términos pedidos, con evidencia por cuenta. Llama a la RPC v3.screen_account_list y persiste el resultado en v3.mcp_screenings para que el export no recalcule.",
  files: ["lib/v3/services/screen-account-list.ts", "supabase/migrations/20260826215500_screening_clave_propia_y_localidad_por_senal.sql"],
  notes: "Tiene clave de matching PROPIA (public.company_screen_key, más laxa que company_core_name y usada sólo acá) y localidad por señal (#145). La RPC se reemplazó dos veces el 24-ago con defectos que sólo aparecieron contra producción, la misma lección que CLAUDE.md registra para el matching de empresas.",
})
addNodeAfter("svc_v3_screening", {
  id: "svc_v3_batch",
  label: "Cotización y lote (batchPlanHash)",
  zone: "v3",
  layer: 3,
  kind: "service",
  desc: "estimate_batch cotiza un lote (hasta 200 cuentas; research, enrichment o ambos) y guarda el plan con un batchPlanHash; create_batch_job lo consume UNA vez —idempotente por (workspace, hash)—, guarda las cuentas, lanza el research y sigue cada ítem; get_batch_job reporta avance. Una sola confirmación del usuario cubre todo el lote.",
  files: ["lib/v3/services/mcp-batch-estimate.ts", "lib/v3/services/mcp-batch-job.ts"],
  notes: "Desde #140/#141 el hash también autoriza créditos de Apollo: mcp_batch_jobs.enrichment_credits_authorized/spent y la RPC v3.increment_batch_credits, que el enrichment de contactos llama al gastar. #144: el tope de cargos dejó de recortar en silencio.",
})
addNodeAfter("svc_v3_batch", {
  id: "svc_v3_mcp_export",
  label: "Export MCP",
  zone: "v3",
  layer: 3,
  kind: "service",
  desc: "create_export: escribe un screening en xlsx o csv al bucket workspace-exports de Supabase Storage, firma la URL y registra el archivo en v3.mcp_exports con vencimiento.",
  files: ["lib/v3/services/mcp-export.ts"],
})
addNodeAfter("svc_v3_mcp_export", {
  id: "svc_v3_spend",
  label: "Ledger y resumen de gasto",
  zone: "v3",
  layer: 3,
  kind: "service",
  desc: "Dos piezas: recordApifyRun (spend-ledger.ts, nunca tira, upsert por run_id) anota el costo REAL de cada corrida de Apify leído de actor-runs/{id}.usageTotalUsd (#142); get_cost_summary (mcp-cost-summary.ts) junta después del hecho IA medida (v3.ai_usage_log), Apollo estimado (contact_enrichment_runs) y Apify (v3.apify_runs), por lote o por período, declarando la calidad de cada número (#138).",
  files: ["lib/v3/services/spend-ledger.ts", "lib/v3/services/mcp-cost-summary.ts"],
  risk: "No cubre todo el gasto: ver OPT-18.",
})
addNodeAfter("db_mcp_logs", {
  id: "db_mcp_execution",
  label: "Ejecución MCP (6 tablas)",
  zone: "v3",
  layer: 4,
  kind: "table",
  desc: "Estado del circuito de ejecución directa: screenings persistidos, exports con vencimiento (más el bucket workspace-exports de Storage), planes cotizados por batchPlanHash, lotes con sus ítems y créditos de Apollo autorizados/gastados, y el ledger de corridas de Apify con su costo real.",
  tables: ["v3.mcp_screenings", "v3.mcp_exports", "v3.mcp_batch_plans", "v3.mcp_batch_jobs", "v3.mcp_batch_job_items", "v3.apify_runs"],
  files: [
    "supabase/migrations/20260824210819_mcp_batch_plans.sql",
    "supabase/migrations/20260825015932_mcp_screenings_and_exports.sql",
    "supabase/migrations/20260825020834_mcp_batch_jobs.sql",
    "supabase/migrations/20260826191459_apollo_en_el_batch_plan_hash.sql",
    "supabase/migrations/20260826203230_ledger_de_gasto_por_empresa.sql",
  ],
})
addEdge({ id: "e195", from: "svc_v3_screening", to: "db_mcp_execution", kind: "write", label: "mcp_screenings" })
addEdge({ id: "e197", from: "svc_v3_batch", to: "db_mcp_execution", kind: "rw", label: "plans / jobs / items" })
addEdge({ id: "e201", from: "svc_v3_mcp_export", to: "db_mcp_execution", kind: "rw", label: "lee screening, registra export" })
addEdge({ id: "e204", from: "svc_v3_spend", to: "db_mcp_execution", kind: "rw", label: "apify_runs + lotes" })
addEdge({ id: "e192", from: "svc_v3_mcp_tools", to: "svc_v3_screening", kind: "call", label: "screen_account_list" })
addEdge({ id: "e193", from: "svc_v3_screening", to: "db_companies", kind: "read", label: "RPC v3.screen_account_list" })
addEdge({ id: "e194", from: "svc_v3_screening", to: "db_signals", kind: "read" })
addEdge({ id: "e196", from: "svc_v3_mcp_tools", to: "svc_v3_batch", kind: "call", label: "estimate / create / get batch" })
addEdge({ id: "e198", from: "svc_v3_batch", to: "svc_v3_research", kind: "call", label: "lanza research por cuenta" })
addEdge({ id: "e199", from: "svc_v3_batch", to: "svc_v3_accounts", kind: "call", label: "guarda las cuentas" })
addEdge({ id: "e200", from: "svc_v3_mcp_tools", to: "svc_v3_mcp_export", kind: "call", label: "create_export" })
addEdge({ id: "e203", from: "svc_v3_mcp_tools", to: "svc_v3_spend", kind: "call", label: "get_cost_summary / scrape" })
addEdge({ id: "e205", from: "svc_v3_spend", to: "db_ai_usage", kind: "read" })
addEdge({ id: "e207", from: "svc_v3_jobs", to: "svc_v3_spend", kind: "call", label: "recordApifyRun" })
addEdge({ id: "e208", from: "api_mcp_explore", to: "svc_v3_spend", kind: "call", label: "recordApifyRun (mcp_explore)" })
addEdge({ id: "e223", from: "svc_v3_contacts", to: "svc_v3_batch", kind: "call", label: "increment_batch_credits" })

// ═══════════════════════════════════════════════════════════════════════════
// Teléfonos — #147, #148, #149, #150
// ═══════════════════════════════════════════════════════════════════════════
addNodeAfter("svc_v3_contacts", {
  id: "svc_v3_phones",
  label: "Teléfonos (pedido y bandeja)",
  zone: "shared",
  layer: 3,
  kind: "service",
  desc: "request_contact_phones (#150) pide a Apollo el waterfall de teléfono (people/match con run_waterfall_phone y webhook_url, ~5 créditos) para hasta 50 contactos por llamada, sólo con email verificado y rol matcheado, salteando a quien ya tiene teléfono o pedido en curso. El número vuelve ASINCRÓNICO por el webhook: receivePhoneForV3 (#148) lo escribe en public.apollo_contacts_cache —sólo si estaba vacío— y mueve v3.account_contacts.phone_status de pending a received o not_available.",
  files: ["lib/v3/services/mcp-contact-phones.ts", "lib/v3/services/contact-phone-inbox.ts", "lib/shared/phone-status.ts"],
  notes: "phone_status habla UN vocabulario en v2 y v3 desde #147 (not_requested | pending | received | not_available, con CHECK en v3.account_contacts). Exige scope contacts:write, cuenta guardada y userConfirmed; sin APOLLO_WEBHOOK_SECRET y URL pública falla ANTES de gastar, porque Apollo cobra el reveal aunque el número no tenga adónde volver. #149: antes de salir a Apollo se mira el cache compartido (splitByContactCache). #150 además copió al cache los teléfonos que v2 ya había pagado (106 filas, según el mensaje del commit).",
  risk: "Un pedido 'pending' no vence nunca: ver OPT-19.",
})
addEdge({ id: "e209", from: "svc_v3_mcp_tools", to: "svc_v3_phones", kind: "call", label: "request_contact_phones" })
addEdge({ id: "e210", from: "svc_v3_phones", to: "ext_apollo", kind: "call", label: "people/match + waterfall" })
addEdge({ id: "e211", from: "svc_v3_phones", to: "db_account_contacts", kind: "rw", label: "phone_status" })
addEdge({ id: "e212", from: "ext_apollo", to: "api_apollo_webhook", kind: "call", label: "callback asíncrono del waterfall" })
addEdge({ id: "e213", from: "api_apollo_webhook", to: "svc_v3_phones", kind: "call", label: "receivePhoneForV3" })
addEdge({ id: "e214", from: "svc_v3_phones", to: "db_apollo_cache", kind: "write", label: "sólo si vacío" })

const webhook = node("api_apollo_webhook")
webhook.zone = "shared"
webhook.desc =
  "Callback de Apollo autenticado por secreto en el path (APOLLO_WEBHOOK_SECRET). Desde el 27-ago (#148) sirve a las DOS versiones: antes de las tres ramas de v2 llama a receivePhoneForV3, que nunca tira, y agrega el resultado v3 a la respuesta y a la metadata de logApolloCall."

addFlow({
  id: "f_phones_mcp",
  name: "Teléfono pedido por MCP",
  version: "v3",
  trigger: "Un agente pide teléfonos con request_contact_phones y userConfirmed",
  desc: "El pedido y la respuesta están desacoplados: Apollo cobra al aceptar el waterfall y devuelve el número minutos después por webhook. Por eso el estado vive en v3.account_contacts.phone_status y no en la respuesta de la tool.",
  steps: [
    { n: 1, nodeId: "svc_v3_mcp_tools", edgeId: "e209", detail: "Valida scope contacts:write, cuenta guardada y confirmación." },
    { n: 2, nodeId: "svc_v3_phones", edgeId: "e211", detail: "Decide a quién pedir y marca phone_status = pending." },
    { n: 3, nodeId: "ext_apollo", edgeId: "e210", detail: "people/match con run_waterfall_phone y webhook_url." },
    { n: 4, nodeId: "api_apollo_webhook", edgeId: "e212", detail: "Apollo devuelve el número al webhook." },
    { n: 5, nodeId: "svc_v3_phones", edgeId: "e213", detail: "receivePhoneForV3 pasa el estado a received o not_available." },
    { n: 6, nodeId: "db_apollo_cache", edgeId: "e214", detail: "El número queda en el cache compartido con v2." },
  ],
})

// ═══════════════════════════════════════════════════════════════════════════
// Apollo: enrichment de organizaciones y dominio por nombre — 06d0c23..628ddb1, #151, #154
// ═══════════════════════════════════════════════════════════════════════════
const apollo = node("svc_apollo")
apollo.label = "Apollo (18 módulos)"
apollo.zone = "shared"
apollo.desc =
  "Search, enrich, organizations, cache por hash de query, validación de títulos, parsers y dominio. El pipeline de decisores vive en lib/shared/ desde el 21-ago. Desde el 26-ago suma el enrichment de ORGANIZACIONES —bulk_enrich de a 10 dominios (bulk-organizations.ts) y un único escritor de columnas (company-writer.ts) que usan tanto el cron como el camino on-demand de organizations.ts—, lectura de rate limits por cabecera (rate-limits.ts) y el barrido de dominio por nombre (domain-lookup*.ts). Por eso pasa de v2 a shared."
apollo.notes =
  "Defectos corregidos el 26-ago que conviene no reintroducir: el enrichment de organizaciones SÍ cuesta créditos y el ledger lo anotaba en cero (countEnrichCredits); bulk_enrich no devuelve tecnologías y eso rompía la guarda del cache (hasEnrichment); las filas en error nunca volvían a la cola y no había tope de intentos (MAX_ATTEMPTS=3, reintento a los 30 min)."

addNodeAfter("cron_v3_enrich_linkedin", {
  id: "cron_v3_apollo_org",
  label: "cron v3-apollo-org-enrichment (10m)",
  zone: "v3",
  layer: 2,
  kind: "cron",
  desc: "Drena v3.apollo_company_enrichment (status pending/error, attempts < 3, next_attempt_at vencido) contra organizations/bulk_enrich y escribe 14 columnas apollo_* en public.companies, sólo donde están vacías. assertCron + acquire_cron_lock + cron_executions (8.639 corridas en los últimos 30 días, consultado el 07-dic).",
  files: ["app/api/cron/v3-apollo-org-enrichment/route.ts", "lib/apollo/org-enrichment-runner.ts"],
  schedule: "*/10 * * * *",
  notes: "No hay kill switch por env: el gasto lo gobierna la COLA. Ningún código de la app inserta filas pending; se siembra a mano (SQL o scripts/460_apollo_org_enrichment.mjs con --max-credits). Corta antes por margen de cuota (20), presupuesto de 45 s o fallo. Detalle menor: attempts tiene default 1, así que una fila sembrada sin attempts=0 recibe dos intentos reales y no tres.",
})
addNodeAfter("cron_v3_apollo_org", {
  id: "cron_v3_apollo_domain",
  label: "cron v3-apollo-domain-lookup (PAUSADO)",
  zone: "v3",
  layer: 2,
  kind: "cron",
  desc: "Barrido de dominio por nombre para las empresas sin website (el 88% del catálogo que no entra a Apollo, #151): organizations/search, gratis pero con cuota de 400/h, presupuesto 350/h contado en apollo_api_calls. Sólo escribe website/logo/org id cuando el match es auto_ok y la columna está vacía. PAUSADO el 08-sep (#154): la ruta existe y responde con el secreto de cron, pero NO está en vercel.json.",
  files: ["app/api/cron/v3-apollo-domain-lookup/route.ts", "lib/apollo/domain-lookup-runner.ts", "lib/apollo/domain-lookup.ts"],
  schedule: "pausado (no está en vercel.json)",
  notes: "La cola v3.apollo_domain_lookup ya está sembrada: ~420.750 filas según pg_class (07-dic). Según el comentario de la ruta, un barrido completo son ~50 días a 350/h.",
})
addNodeAfter("db_apollo_cache", {
  id: "db_apollo_org_enrichment",
  label: "v3.apollo_company_enrichment / apollo_domain_lookup",
  zone: "v3",
  layer: 4,
  kind: "table",
  desc: "Las dos colas-checkpoint de Apollo por empresa (PK company_id, status, attempts, next_attempt_at, payload). apollo_company_enrichment: ~640 filas; apollo_domain_lookup: ~420.750 sembradas de una vez con company_core_name (estimaciones de pg_class, 07-dic).",
  tables: ["v3.apollo_company_enrichment", "v3.apollo_domain_lookup"],
  files: ["supabase/migrations/20260826120000_apollo_enrichment_columnas_y_checkpoint.sql", "supabase/migrations/20260827205412_checkpoint_de_dominio_por_nombre.sql"],
})
addEdge({ id: "e218", from: "cron_v3_apollo_org", to: "svc_apollo", kind: "call", label: "runApolloOrgEnrichment" })
addEdge({ id: "e219", from: "svc_apollo", to: "db_apollo_org_enrichment", kind: "rw", label: "colas checkpoint" })
addEdge({ id: "e220", from: "svc_apollo", to: "db_companies", kind: "write", label: "columnas apollo_* (sólo vacías)" })
addEdge({ id: "e221", from: "cron_v3_apollo_domain", to: "svc_apollo", kind: "call", label: "PAUSADO (#154)" })
addEdge({ id: "e224", from: "cron_v3_apollo_org", to: "db_cron_exec", kind: "write" })

const companies = node("db_companies")
companies.desc =
  "Núcleo del dato: ~530k empresas (estimación de pg_class, 07-dic; eran ~488k). Desde el 26-ago guarda 14 columnas apollo_* (tecnologías con índice GIN, revenue, año de fundación, keywords, crecimiento y dotación por área, industrias, NAICS/SIC, ciudad, provincia, ticker) y linkedin_company_id write-once (pasó de 3.955 a 14.481 según el commit e8e1d75)."

// ═══════════════════════════════════════════════════════════════════════════
// Identidad de contactos (capa 2) y señales canónicas (capa 1)
// ═══════════════════════════════════════════════════════════════════════════
addNodeAfter("db_contacts", {
  id: "db_contact_identities",
  label: "public.contact_identities / v3.contact_merges",
  zone: "shared",
  layer: 4,
  kind: "table",
  desc: "Identidad de persona separada de la fila: cada contacto tiene N identidades (linkedin_slug, linkedin_suffix, email, phone) que mantiene el trigger trg_sync_contact_identities, y resolve_contact_id decide a qué contacto pertenece una fila nueva del ETL. v3.contact_merges registra cada fusión con snapshot del duplicado para poder revertirla (revert_contact_merge).",
  tables: ["public.contact_identities", "v3.contact_merges"],
  files: [
    "supabase/migrations/20260825000000_contact_identity_resolution.sql",
    "supabase/migrations/20260825001000_contact_merge.sql",
    "supabase/migrations/20260825163000_previous_positions_aditivo.sql",
  ],
  notes: "~1,49M identidades y ~1.250 fusiones (pg_class, 07-dic). El perfil vigente manda sobre el contenido (no el master) y se vetan perfiles discordantes; las posiciones previas se fusionan de forma aditiva (merge_previous_positions).",
})
addEdge({ id: "e217", from: "svc_etl", to: "db_contact_identities", kind: "rw", label: "resolve_contact_id + trigger" })

addNodeAfter("svc_shared_evidence", {
  id: "svc_shared_canonical_signals",
  label: "Señales canónicas (compartido)",
  zone: "shared",
  layer: 3,
  kind: "service",
  desc: "Capa 1 (24-ago): una señal es (entrada del diccionario, persona), no una fila de public.signals. personKeyOf/signalKeyOf colapsan las filas duplicadas por re-ingesta; linkedin-profile.ts normaliza slug, sufijo y base de la URL de perfil. Lo usan el resumen de señales de v3 y el drawer de v2, así que los dos cuentan igual.",
  files: ["lib/shared/canonical-signals.ts", "lib/shared/linkedin-profile.ts"],
})
addEdge({ id: "e215", from: "svc_v3_signals", to: "svc_shared_canonical_signals", kind: "call" })

addFiles("svc_etl", [
  "supabase/migrations/20260825160000_consolidar_funciones_vivas.sql",
  "supabase/migrations/20260825161000_merge_conserva_identidad.sql",
  "supabase/migrations/20260825162000_etl_jobs_no_ensucia_identidad.sql",
])
node("svc_etl").notes =
  "Fase 0 (25-ago): el pipeline dejó de perder y ensuciar identidad de empresas. Una sola normalización canónica (company_core_name; se borró normalize_company_name), merge_companies conserva identidad y linkedin_company_id, y el ETL de vacantes no pisa la identidad de la empresa."

addContactPoint({
  id: "cp_contact_identity",
  title: "Identidad de persona (contact_identities)",
  severity: "alta",
  nodes: ["svc_etl", "db_contact_identities", "db_contacts", "svc_v3_contacts"],
  desc: "El ETL de v2 resuelve y fusiona personas en public.contact_identities; v3 lee esos contactos para cobertura, decisores y teléfonos. Las fusiones quedan en v3.contact_merges.",
  impact: "Un cambio en resolve_contact_id o en las reglas de fusión cambia qué persona ve v3 y qué contactos cuenta v2, a la vez.",
})

// ═══════════════════════════════════════════════════════════════════════════
// Vacantes, diccionario e icebreakers
// ═══════════════════════════════════════════════════════════════════════════
const jobs = node("db_job_postings")
jobs.desc =
  "Vacantes: insumo del diccionario en v2 y de la interpretación en v3. Desde el 25-ago la ingesta parsea el posted_at REAL (parse_job_posted_at) y se recuperó la fecha de 25.056 vacantes mal fechadas (tabla de reparación public.job_posted_at_repair, reversible)."
jobs.notes =
  "is_active NUNCA fue cierto y se dejó de leer en las RPC de export, búsqueda y explore (migración 20260825141319). Los conteos de vacantes son históricos, y el MCP lo dice."

const dict = node("db_dictionary")
dict.desc =
  "Vendors, productos, procesos, jobs, matches y cache de patrones. Desde el 24-ago dictionary_products tiene taxonomía de tres ejes (categoria, ciclo_vida) y keywords con co-ocurrencia (keywords_contexto, keywords_excluye); el 25-ago se impuso 'un keyword, una entrada' con plan y reparación reversibles en v3 (keyword_ownership_plan/moves, signal_keyword_repairs, dictionary_snapshot)."

const ice = node("svc_v3_icebreakers")
ice.desc =
  "Dos caminos. DETERMINÍSTICO (#124, 24-ago): build_evidence_icebreaker arma el texto con una plantilla que cita la evidencia persistida, sin llamar a ningún modelo, con registro voseo/tuteo/usted por país y la evidencia cercada como texto no confiable. CON IA: generate_account_icebreaker del MCP y la tool de chat siguen llamando a generateText con MODELS.WRITER."
addFiles("svc_v3_icebreakers", [
  "lib/v3/services/icebreaker-deterministic.ts",
  "lib/v3/services/icebreaker-template.ts",
  "lib/v3/services/icebreaker-register.ts",
  "lib/v3/services/untrusted-text.ts",
])

// ═══════════════════════════════════════════════════════════════════════════
// Correcciones de nodos que ya estaban mal o quedaron viejos
// ═══════════════════════════════════════════════════════════════════════════
const refresh = node("cron_v3_refresh")
refresh.label = "cron v3-refresh-accounts (15m, 06-11)"
refresh.schedule = "*/15 6-11 * * *"

const cronExec = node("db_cron_exec")
cronExec.desc = "Log de ejecuciones de cron: ~2,1M de filas (pg_class, 07-dic; eran ~1,3M)."
cronExec.risk = "Tiene RLS desde el 18-ago, pero cleanup_old_import_data NO la purga: crece sin techo (ver OPT-05)."

const sync = node("cron_sync_users")
sync.desc =
  "CORREGIDO el 07-dic: NO sincroniza auth.users hacia profiles. Llama a syncAllUsers (app/actions/resend.ts), que recorre auth.admin.listUsers y sincroniza cada usuario con Resend. Y en la práctica NO CORRE: ver OPT-17."
sync.risk = "La ruta sólo exporta POST y valida un header x-cron-secret; Vercel Cron llama por GET con Authorization: Bearer. Ver OPT-17."

addFiles("svc_v3_imports", ["app/api/v3/account-imports/blob-upload/route.ts"])
addFiles("svc_normalize", ["app/api/v3/admin/normalize-country-phase5/route.ts"])
node("svc_normalize").notes =
  "app/api/v3/admin/normalize-country-phase5 es un endpoint MANUAL (no está en vercel.json) para la Fase 5 de normalización de país con IA. Valida su propio Bearer contra CRON_SECRET o API_SECRET con startsWith, en vez de pasar por assertCron."

const landing = node("ui_v2_landing")
landing.desc =
  "Home pública con estadísticas precalculadas. Desde el 26-nov (#165) vende ASCI como servidor MCP, con tipografía Inter / Inter Tight cargada en el layout, favicon SVG, imagen OG nueva y llms.txt. Es sólo copy y UI: no agrega rutas."
addFiles("ui_v2_landing", ["app/(landing)/layout.tsx", "app/opengraph-image.tsx", "public/llms.txt", "public/llms-full.txt"])

// ═══════════════════════════════════════════════════════════════════════════
// PASO 2 — re-verificación de hallazgos abiertos
// ═══════════════════════════════════════════════════════════════════════════
const o02 = opt("OPT-02")
o02.fix =
  "RESUELTA el 12-ago-2026. lib/cron-auth.ts (assertCron) unifica las 3+ variantes inline que habían divergido. cleanup y process-dictionary, que sólo logueaban y continuaban, ahora devuelven 401. Re-verificado el 07-dic: las 13 rutas de app/api/cron/ (incluidas las dos de Apollo) pasan por assertCron. La excepción es sync-users, que vive fuera de app/api/cron y conserva su chequeo inline — y por eso nunca corre (ver OPT-17)."

const o05 = opt("OPT-05")
o05.title = "EMPEORÓ: cron_executions tiene RLS pero sigue sin retención, y ya va por ~2,1M filas"
o05.evidence = [
  "public.cron_executions: ~2,1M filas (pg_class, 07-dic); eran ~1,3M el 24-ago",
  "cleanup_old_import_data purga import_rows, import_batches y debug_events, no cron_executions",
  "~200k corridas en 30 días: process-queue y process-dictionary (86k cada uno), más los crons de 10 min",
]
o05.finding =
  "La mitad de seguridad está hecha (RLS desde la migración 20260818220610). La de datos empeoró: en tres meses y medio la tabla sumó ~800k filas, y el cron de enrichment de Apollo agregó otras ~8.600 corridas al mes. Nada la purga."

const o06 = opt("OPT-06")
o06.title = "EMPEORÓ: 12 archivos instancian createClient crudo (dos crons de Apollo nuevos)"
o06.evidence = [
  "grep de import NO type de @supabase/supabase-js fuera de lib/supabase/: 12 archivos, todos con createClient(",
  "nuevos desde el 24-ago: app/api/cron/v3-apollo-org-enrichment y v3-apollo-domain-lookup",
  "resto: app/actions/dictionary.ts, 5 crons (cleanup, monitor, process-dictionary, process-queue, refresh-landing-stats), v3-enrich-companies-linkedin, ingest/upload, landing-stats, v3/admin/normalize-country-phase5",
]
o06.finding =
  "Recontado el 07-dic con un criterio más estricto que el anterior: el '13' del 24-ago incluía imports de sólo-tipo (components/v3/navbar.tsx importa el tipo User; account-brief-row.ts el tipo SupabaseClient), que no instancian nada. Con el criterio correcto eran 10 y hoy son 12: los dos crons nuevos de Apollo copiaron el patrón. El lado bueno: los runners de lib/apollo/ reciben el cliente inyectado (import type), así que el crudo queda en la ruta."

const o07 = opt("OPT-07")
o07.title = "PARCIAL: el andamiaje MCP se factorizó para estándar y admin, no para Explore y Perfiles"
o07.evidence = [
  "lib/v3/mcp-server-tools.ts (createV3McpHandler, 681 líneas) — usado por server/ (33 líneas) y admin/ (41)",
  "app/api/v3/mcp/explore/[transport]/route.ts (499) y profiles/[transport]/route.ts (307) siguen con createMcpHandler + withMcpAuth propios",
]
o07.finding =
  "El 26-ago (#139) se hizo exactamente el fix propuesto para el servidor estándar: createV3McpHandler recibe el perfil y monta transporte, auth, auditoría y cuota; la ruta quedó en 33 líneas y el servidor admin nació encima sin copiar nada. Explore y Perfiles NO migraron: siguen con su propia copia del bloque de transporte, auth y mapa de nextAction."
o07.fix =
  "Llevar Explore y Perfiles a la misma factory (con su lista de tools y su scope). Hoy un arreglo en el manejo de errores se hace dos veces en vez de tres."

const d12 = dead("DEAD-12")
d12.title = "Tablas de v3 sin LECTOR: bookmark_dedupe_log y dictionary_term_suggestions"
d12.evidence = [
  "v3.dictionary_term_suggestions: ~765 filas, la ESCRIBE suggestDictionaryTerm (jobs-interpreter.ts, radar.ts)",
  "v3.bookmark_dedupe_log: ~21 filas, sólo la tocan scripts/417 y 419",
]
d12.finding =
  "CORREGIDO el 07-dic: la entrada decía que dictionary_term_suggestions no aparecía en el código, y no era cierto. Los agentes de interpretación de vacantes y de radar proponen términos ahí (lib/v3/services/dictionary.ts:291). Lo que falta es quien las LEA: no hay pantalla ni tool que muestre las ~765 sugerencias. bookmark_dedupe_log sí es sólo de scripts."
d12.verification =
  "Grep de ambos nombres en app, lib y components, y conteo estimado por pg_class (07-dic)."
d12.recommendation =
  "dictionary_term_suggestions no es código muerto sino una bandeja sin lector: o se le da una vista en el admin del diccionario, o se deja de escribir. bookmark_dedupe_log puede archivarse."

// DEAD-03, -04, -05, -09, -10, -13: re-verificados el 07-dic, siguen ciertos
// (archivos presentes, mismos tamaños salvo tech-radar.ts que tiene 369 líneas,
// grep de importadores en cero). DEAD-11: el código sólo lee APOLLO_WEBHOOK_SECRET;
// la presencia de la variable con typo en Vercel no se verificó (no se consultó
// el inventario de variables).
dead("DEAD-03").loc = 369
dead("DEAD-11").verification =
  "Inventario de variables de entorno del proyecto: ambas presentes (al 24-ago). El 07-dic se confirmó que el código lee SÓLO APOLLO_WEBHOOK_SECRET (webhook, app/actions/apollo.ts y mcp-contact-phones.ts); NO se volvió a verificar si la variable con typo sigue cargada en Vercel."

// ── Hallazgos nuevos ────────────────────────────────────────────────────────
addOpt({
  id: "OPT-17",
  title: "El cron sync-users no puede ejecutarse",
  severity: "media",
  area: "operación",
  evidence: [
    "app/api/sync-users/route.ts: sólo exporta POST y valida request.headers.get('x-cron-secret')",
    "vercel.json: /api/sync-users a las 02:00 todos los días",
    "app/actions/resend.ts syncAllUsers: createClient() de cookies + auth.admin.listUsers()",
  ],
  finding:
    "Vercel Cron invoca la ruta por GET y autentica con Authorization: Bearer CRON_SECRET. La ruta no tiene GET (Next responde 405) y, aunque lo tuviera, espera un header x-cron-secret que Vercel no manda. Además syncAllUsers usa el cliente de cookies, sin service_role, para auth.admin.listUsers, que lo exige. Y el mapa lo describía mal: no sincroniza profiles sino la audiencia de Resend.",
  why: "Es un cron que figura como activo en vercel.json y en la página de procesamiento del admin ('Diario 2am') pero, según el código, no hace nada. No escribe en cron_executions, así que su ausencia no se ve. Verificado sólo leyendo el código: NO se consultaron los logs de Vercel.",
  fix: "Decidir si la sincronización con Resend sigue haciendo falta. Si sí: exportar GET con assertCron y usar el cliente admin. Si no: sacarlo de vercel.json y de app/actions/processing.ts.",
})
addOpt({
  id: "OPT-18",
  title: "La contabilidad de gasto tiene tres agujeros",
  severity: "media",
  area: "costos",
  evidence: [
    "lib/v3/services/linkedin-company-enrichment.ts llama a Apify (run-sync-get-dataset-items) cada 10 min y nunca a recordApifyRun",
    "v3.apify_runs.source CHECK: cron_first_pass | cron_monthly | ui_kick | mcp_tool | mcp_explore (no hay valor para el enrichment de LinkedIn)",
    "lib/v3/services/mcp-cost-summary.ts lee ai_usage_log, contact_enrichment_runs, apify_runs y mcp_batch_jobs; no lee apollo_api_calls",
  ],
  finding:
    "get_cost_summary se presenta como el resumen del gasto y declara la calidad de cada número, pero no ve: (1) el actor de Apify del enrichment de LinkedIn, el de mayor frecuencia; (2) los reveals de teléfono de Apollo (~5 créditos cada uno, anotados sólo en apollo_api_calls); (3) los créditos del enrichment de organizaciones, por cron y on-demand.",
  why: "La instrumentación de #142 existe justamente para poder decir cuánto cuesta una cuenta. Un resumen que omite los caminos automáticos subestima sin avisar.",
  fix: "Llamar a recordApifyRun desde runLinkedInEnrichment con un source nuevo, y que get_cost_summary sume los créditos de apollo_api_calls por endpoint (o declare explícitamente que no los incluye).",
})
addOpt({
  id: "OPT-19",
  title: "Un teléfono pedido queda 'pending' para siempre si el webhook no llega",
  severity: "baja",
  area: "datos",
  evidence: [
    "lib/v3/services/mcp-contact-phones.ts:222 marca phone_status = 'pending'",
    "contact-phone-inbox.ts es el único que lo saca de pending; ningún cron toca v3.account_contacts",
  ],
  finding:
    "Si Apollo acepta el waterfall pero el callback no llega (URL de preview, secreto rotado, caída), el contacto queda pending sin vencimiento, y decidirPedidos lo saltea como 'pedido en curso' en todos los pedidos siguientes.",
  why: "El crédito ya se cobró y el contacto queda bloqueado para un reintento. v2 tiene una ventana sobre phone_requested_at (app/actions/apollo.ts:615); v3 no.",
  fix: "Tratar como vencido un pending con phone_requested_at más viejo que N horas, en decidirPedidos o en un barrido.",
})
addDead({
  id: "DEAD-17",
  title: "lib/apollo/usage-stats.ts sin callers",
  severity: "baja",
  loc: 0,
  evidence: ["lib/apollo/usage-stats.ts (fetchUsageStats)", "grep de usage-stats y fetchUsageStats en app, lib y components: sin importadores"],
  finding: "Entró con el trabajo de Apollo del 26-ago. Los scripts 460 y 470 resuelven la cuota con su propia lógica y los runners leen rate limits de las cabeceras (rate-limits.ts).",
  verification: "Grep el 07-dic.",
  recommendation: "Borrarlo, o usarlo desde get_cost_summary para cerrar el punto (3) de OPT-18.",
})

// ═══════════════════════════════════════════════════════════════════════════
// Validación de integridad referencial
// ═══════════════════════════════════════════════════════════════════════════
const ids = new Set(j.nodes.map((n) => n.id))
const errs = []
for (const e of j.edges) {
  if (!ids.has(e.from)) errs.push(`arista ${e.id}: 'from' inexistente -> ${e.from}`)
  if (!ids.has(e.to)) errs.push(`arista ${e.id}: 'to' inexistente -> ${e.to}`)
}
const edgeIds = new Set(j.edges.map((e) => e.id))
for (const f of j.flows ?? []) {
  for (const s of f.steps ?? []) {
    if (s.nodeId && !ids.has(s.nodeId)) errs.push(`flujo ${f.id}: nodeId inexistente -> ${s.nodeId}`)
    if (s.edgeId && !edgeIds.has(s.edgeId)) errs.push(`flujo ${f.id}: edgeId inexistente -> ${s.edgeId}`)
  }
}
for (const c of j.contactPoints ?? []) {
  for (const n of c.nodes ?? []) if (!ids.has(n)) errs.push(`contactPoint ${c.id}: nodo inexistente -> ${n}`)
}
const dups = (arr) => arr.filter((id, i, a) => a.indexOf(id) !== i)
for (const [name, arr] of [
  ["nodos", j.nodes.map((n) => n.id)],
  ["aristas", j.edges.map((e) => e.id)],
  ["flujos", j.flows.map((f) => f.id)],
  ["contactPoints", j.contactPoints.map((c) => c.id)],
  ["optimizations", j.optimizations.map((o) => o.id)],
  ["deadCode", j.deadCode.map((d) => d.id)],
]) {
  const d = dups(arr)
  if (d.length) errs.push(`${name} duplicados: ${d.join(", ")}`)
}

if (errs.length) {
  console.error("[v0] VALIDACION FALLIDA, no se escribe nada:")
  for (const e of errs) console.error("  -", e)
  process.exit(1)
}

writeFileSync(PATH, JSON.stringify(j, null, 2) + "\n")
console.log("[v0] OK. Claves:", Object.keys(j).join(", "))
console.log(
  `[v0] nodes ${before.nodes} -> ${j.nodes.length} | edges ${before.edges} -> ${j.edges.length} | ` +
    `flows ${before.flows} -> ${j.flows.length} | contactPoints ${before.cps} -> ${j.contactPoints.length} | ` +
    `optimizations ${before.opts} -> ${j.optimizations.length} | deadCode ${before.dead} -> ${j.deadCode.length}`,
)
console.log("[v0] Integridad referencial: sin referencias rotas ni ids duplicados.")
