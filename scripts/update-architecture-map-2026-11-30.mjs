/**
 * Actualiza docs/architecture-map.json con lo que entró entre el 24-ago-2026
 * (commit 1a7ee0c, la última vez que se tocó el mapa) y el 30-nov-2026.
 *
 * QUÉ CUBRE. 77 commits sin merges, casi todos del 24 al 27-ago, más dos sueltos:
 * la pausa del barrido de dominio (#154, 08-sep) y la landing nueva (#165, 26-nov).
 * Por tema:
 *
 *   #136-#140, #143, #147  MCP admin: el flag `unrestricted`, el workspace admin
 *                          como excepción declarada, un CUARTO endpoint MCP que
 *                          comparte la registración de tools con el estándar.
 *   #124, d1e60cf, 38518a0 Lotes por MCP: screen_account_list, estimate_batch,
 *                          create_batch_job, create_export, icebreaker sin IA.
 *   #138, #142             get_cost_summary y el ledger de Apify (v3.apify_runs).
 *   #147-#150              Teléfonos: phone_status con el vocabulario de v2, el
 *                          webhook de Apollo aprende el camino v3, backfill y tool.
 *   934beef, #151, #154    Dos crons nuevos de Apollo sobre colas sembradas; el de
 *                          dominio por nombre quedó PAUSADO el 08-sep.
 *   06d0c23..628ddb1       Enrichment de organizaciones de Apollo (company-writer,
 *                          rate-limits, bulk_enrich) y sus fixes de producción.
 *   capa 1 / capa 2        Señal canónica (diccionario, persona), identidad de
 *                          contacto y fusión reversible de duplicados.
 *   12cd806, 45x-459       ETL: una sola normalización canónica, merges que
 *                          conservan identidad, posted_at real en vacantes.
 *   #165                   Landing pública: ASCI presentado como servidor MCP.
 *
 * POR QUÉ CADA DECISIÓN DE ESTA PASADA
 *
 * - Las tablas se contaron contra la base (information_schema, 30-nov): public
 *   55 -> 58 y v3 53 -> 68. No se dedujeron de las migraciones.
 * - Se sumó OPT-17 (seguridad) porque el Security Advisor de Supabase marca HOY en
 *   nivel ERROR cinco tablas expuestas por la API sin RLS, cuatro de ellas
 *   creadas en esta ventana, con DELETE/UPDATE/INSERT concedidos a anon. Esto es
 *   un hallazgo, no un arreglo: el mapa no toca la base.
 * - El cron de dominio por nombre se dibuja con su estado real (pausado, fuera de
 *   vercel.json, con 397k filas pendientes en la cola) en vez de omitirlo: la ruta
 *   existe, se puede correr a mano y reanudarlo es una línea.
 * - mcpTools pasa a contar tools DISTINTAS (45 + 8 + 3 = 56). Desde #139 las del
 *   estándar y las del admin son la MISMA registración en
 *   lib/v3/mcp-server-tools.ts, así que contarlas dos veces inflaría el número;
 *   el grep por ruta que usaba esta rutina ya no sirve para server y admin.
 * - Se corrigió un error PREEXISTENTE del mapa: el schedule de
 *   v3-refresh-accounts es "*\/15 6-11 * * *" desde el 21-ago (af70086), no
 *   "0 6,7,8". Y OPT-13 citaba un archivo (app/actions/v3/csv-import.ts) que ya
 *   no existía cuando se escribió la pasada del 24-ago.
 *
 * Idempotente: todas las escrituras son asignaciones o upserts por id.
 *
 * Correr:  node scripts/update-architecture-map-2026-11-30.mjs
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

const find = (arr, kind) => (id) => {
  const x = arr().find((o) => o.id === id)
  if (!x) throw new Error(`${kind} inexistente: ${id}`)
  return x
}
const node = find(() => j.nodes, "Nodo")
const opt = find(() => j.optimizations, "Optimizacion")
const dead = find(() => j.deadCode, "DeadCode")
const cp = find(() => j.contactPoints, "ContactPoint")

const upsertIn = (arr, item) => {
  const at = arr.findIndex((x) => x.id === item.id)
  if (at >= 0) arr[at] = item
  else arr.push(item)
}
/** Inserta un nodo despues de otro; si ya existe, lo reemplaza en su lugar. */
const addNodeAfter = (afterId, n) => {
  const at = j.nodes.findIndex((x) => x.id === n.id)
  if (at >= 0) {
    j.nodes[at] = n
    return
  }
  const prev = j.nodes.findIndex((x) => x.id === afterId)
  if (prev < 0) throw new Error(`addNodeAfter: ancla inexistente ${afterId}`)
  j.nodes.splice(prev + 1, 0, n)
}
const addEdge = (e) => upsertIn(j.edges, e)
const addFlow = (f) => upsertIn(j.flows, f)
const addContactPoint = (c) => upsertIn(j.contactPoints, c)
const addDead = (d) => upsertIn(j.deadCode, d)
const addOpt = (o) => upsertIn(j.optimizations, o)

// ═══════════════════════════════════════════════════════════════════════════
// meta
// ═══════════════════════════════════════════════════════════════════════════
j.meta.generatedAt = "2026-11-30"
j.meta.summary =
  "Monorepo Next.js único donde conviven ASCI v2 (producción, schema public) y ASCI v3 (multitenant, schema v3) sobre la MISMA base Supabase. El aislamiento es por schema, no por proyecto ni por base. " +
  "Actualización 2026-11-30: repaso de los 77 commits que entraron desde el 24-ago (casi todos del 24 al 27-ago, más la pausa del barrido de dominio el 08-sep y la landing nueva el 26-nov). Lo que cambió, por orden de peso: " +
  "(1) SEGURIDAD, ABIERTO — el Security Advisor marca en nivel ERROR cinco tablas expuestas por la API sin RLS y con DELETE/UPDATE/INSERT para anon; cuatro entraron en esta ventana (v3.apollo_company_enrichment, v3.apollo_domain_lookup, v3.contact_merges y el respaldo public.dictionary_backup_20260824). Ver OPT-17. " +
  "(2) MCP ADMIN — un cuarto endpoint MCP (/api/v3/mcp/admin) para el workspace donde ASCI arma informes on-demand: mismas 45 tools que el estándar, registradas UNA vez en lib/v3/mcp-server-tools.ts, con otro texto y sin topes de cupo; se entra solo con credencial `unrestricted`. OPT-07 quedó resuelta a medias por esto. " +
  "(3) LOTES POR MCP — screen_account_list (cruce de una lista del cliente contra términos), estimate_batch (UNA cotización y un batchPlanHash para todo el lote), create_batch_job, create_export (archivo en Storage y URL firmada) y un icebreaker determinístico, sin IA. " +
  "(4) COSTO DECLARADO — get_cost_summary junta IA (medido), Apollo (estimado) y Apify (medido por corrida en v3.apify_runs), y cada número dice de qué calidad es; null no es cero. " +
  "(5) APOLLO SOBRE COLAS SEMBRADAS — dos crons nuevos: enrichment de organizaciones (cola vacía = gasto cero) y dominio por nombre, PAUSADO desde el 08-sep con 397k filas pendientes. Los teléfonos pedidos desde v3 ya vuelven por el webhook. " +
  "(6) IDENTIDAD — señal canónica = (entrada de diccionario, persona), identidad de contacto en public.contact_identities con fusión reversible, y una sola normalización de nombres de empresa en el ETL."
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
// MCP — el server estándar se volvió un factory compartido, y apareció el admin
// (#136, #139, #140, #143, #147)
// ═══════════════════════════════════════════════════════════════════════════
const mcpStd = node("api_mcp_server")
mcpStd.label = "MCP estándar (45 tools)"
mcpStd.desc =
  "El primero de los servidores MCP y el único que conversa con las señales ya interpretadas por el diccionario. Desde el 26-ago (#139) la ruta es un archivo de 33 líneas: las 45 tools, el transporte, la auth, la cuota y la auditoría viven en lib/v3/mcp-server-tools.ts (createV3McpHandler), que el endpoint admin reusa tal cual. Scope base companies:read / signals:read / accounts:read."
mcpStd.files = ["app/api/v3/mcp/server/[transport]/route.ts", "lib/v3/mcp-server-tools.ts"]
mcpStd.risk =
  "El monolito no desapareció, se mudó: lib/v3/mcp-server-tools.ts concentra las 45 registraciones y el andamiaje. Lo que se ganó es que un arreglo de auth o de errores ya no se hace dos veces entre estándar y admin (ver OPT-07)."

addNodeAfter("api_mcp_server", {
  id: "api_mcp_admin",
  label: "MCP admin (mismas 45 tools)",
  zone: "v3",
  layer: 2,
  kind: "mcp",
  desc: "Perfil del equipo de ASCI para armar informes on-demand sobre el catálogo GLOBAL. Las tools son EXACTAMENTE las del estándar —misma registración—; lo propio de la ruta son las `instructions` y nueve reglas de descripción (ADMIN_DESCRIPTION_RULES). Hace falta una ruta aparte porque el prompt es por server, no por credencial: con el permiso pero sin el texto, el modelo seguía pidiendo confirmación cuenta por cuenta.",
  files: ["app/api/v3/mcp/admin/[transport]/route.ts", "lib/v3/admin-workspace.ts"],
  notes:
    "El acceso lo cierra createV3McpHandler: una credencial sin el marcador `unrestricted` se rechaza en el handshake. La excepción está declarada en UN lugar (lib/v3/admin-workspace.ts): ese workspace queda fuera del cron de refresh mensual y de los topes de cupo, pero Apollo se avisa siempre y lo destructivo sigue pidiendo confirmación. Desde #143 se puede usar desde un conector de claude.ai (OAuth con unrestricted solo para superadmin global en el workspace admin).",
  risk: "Es un perfil sin topes de gasto por diseño. Lo que lo hace defendible es get_cost_summary al cierre de cada informe; si ese número deja de ser confiable, el perfil pierde su contrapeso.",
})
addEdge({ id: "e193", from: "ext_mcp_client", to: "api_mcp_admin", kind: "call", label: "tool call (unrestricted)" })
addEdge({ id: "e194", from: "api_mcp_admin", to: "svc_v3_mcp_tools", kind: "call", label: "misma registración que el estándar" })
addEdge({ id: "e195", from: "api_mcp_admin", to: "svc_v3_mcp_auth", kind: "call", label: "exige unrestricted" })

const mcpAuth = node("svc_v3_mcp_auth")
mcpAuth.desc =
  "OAuth, API keys y resolución de acceso/plan por request, para los CUATRO endpoints MCP. Cada tipo de key tiene su scope (standard, admin, explore:read, profiles:read). Desde el 24-ago los scopes por tipo de key viven en UN solo archivo, lib/v3/mcp-key-scopes.ts, que leen la creación de la key y la validación."
mcpAuth.files = ["lib/v3/mcp-auth.ts", "lib/v3/mcp-oauth.ts", "lib/v3/api-key-access.ts", "lib/v3/mcp-key-scopes.ts"]
mcpAuth.notes =
  "Bug que motivó mcp-key-scopes.ts (7d11403, 24-ago): el set de `standard` no incluía accounts:write, contacts:write, documents:* ni recommendations:read, y como los scopes se guardan en la fila al crear la key, una key standard nueva tenía NUEVE tools inalcanzables, save_account entre ellas. Con OAuth andaba. Derivar el set en la validación arregló las keys ya emitidas sin migración. Antes (13-ago) ya se habían corregido explore:read y profiles:read, que existían como scope de API key pero no se ofrecían en OAuth."

// ═══════════════════════════════════════════════════════════════════════════
// Lotes por MCP (#124, d1e60cf, 38518a0, #140, #144, #145)
// ═══════════════════════════════════════════════════════════════════════════
addNodeAfter("svc_v3_mcp_tools", {
  id: "svc_v3_mcp_batch",
  label: "Lotes por MCP (screening → cotización → ejecución → export)",
  zone: "v3",
  layer: 3,
  kind: "service",
  desc: "El circuito para trabajar sobre una LISTA de cuentas en vez de una por una. screen_account_list cruza la lista del cliente contra términos en una llamada (antes: 9 llamadas paginando ~80k tokens y matcheo a mano); estimate_batch devuelve UNA cotización y un batchPlanHash para todo el lote; create_batch_job lo ejecuta apoyándose en la máquina de estados de research_jobs que ya existía; create_export deja el entregable en Storage (bucket workspace-exports) y le da al modelo solo una URL firmada de 24 h.",
  files: [
    "lib/v3/services/screen-account-list.ts",
    "lib/v3/services/mcp-batch-estimate.ts",
    "lib/v3/services/mcp-batch-job.ts",
    "lib/v3/services/mcp-export.ts",
    "lib/v3/services/icebreaker-deterministic.ts",
    "lib/v3/services/icebreaker-template.ts",
    "lib/v3/services/icebreaker-register.ts",
    "lib/v3/services/untrusted-text.ts",
  ],
  notes:
    "Regla de estimate_batch: si no hay telemetría suficiente, el costo viaja null y lo dice — un número inventado en una pantalla de autorización de presupuesto se lee como medido. Desde #140/#144 el batchPlanHash autoriza también créditos de Apollo y el tope de cargos dejó de recortar en silencio. El tope de screen_account_list bajó de 200 a 100 nombres al medir contra producción (lo sintético daba 5,6 s para 200). El icebreaker de evidencia es determinístico: plantilla + registro de idioma por país, sin IA, y el texto de terceros pasa por untrusted-text antes de entrar a la plantilla.",
})
addEdge({ id: "e196", from: "svc_v3_mcp_tools", to: "svc_v3_mcp_batch", kind: "call" })
addEdge({ id: "e197", from: "svc_v3_mcp_batch", to: "svc_v3_signals", kind: "call", label: "screening por término" })
addEdge({ id: "e198", from: "svc_v3_mcp_batch", to: "db_research_jobs", kind: "rw", label: "lote = N research_jobs" })

addNodeAfter("db_mcp_logs", {
  id: "db_mcp_batches",
  label: "Lotes MCP (5 tablas)",
  zone: "v3",
  layer: 4,
  kind: "table",
  desc: "Screenings persistidos, cotizaciones (batchPlanHash con TTL de 60 min), lotes en ejecución con su estado por cuenta, y los exports generados.",
  tables: ["v3.mcp_screenings", "v3.mcp_batch_plans", "v3.mcp_batch_jobs", "v3.mcp_batch_job_items", "v3.mcp_exports"],
  files: [
    "supabase/migrations/20260824210819_mcp_batch_plans.sql",
    "supabase/migrations/20260825015932_mcp_screenings_and_exports.sql",
    "supabase/migrations/20260825020834_mcp_batch_jobs.sql",
  ],
  notes: "Las cinco tienen RLS habilitado (verificado el 30-nov). El archivo del export vive en Storage; la tabla guarda storage_path y la URL se firma en el momento, no se persiste.",
})
addEdge({ id: "e199", from: "svc_v3_mcp_batch", to: "db_mcp_batches", kind: "rw" })

// ═══════════════════════════════════════════════════════════════════════════
// Costo declarado (#138, #142)
// ═══════════════════════════════════════════════════════════════════════════
addNodeAfter("svc_v3_usage", {
  id: "svc_v3_cost",
  label: "Costo declarado (get_cost_summary + ledger de Apify)",
  zone: "v3",
  layer: 3,
  kind: "service",
  desc: "Junta en una respuesta lo que ya se registraba en tres lugares: IA (v3.ai_usage_log, medido), Apollo (créditos × tarifa, estimado) y Apify (usageTotalUsd por corrida en v3.apify_runs, medido). Cada número declara su calidad —measured, estimated, partial, unavailable— y lo que no se sabe viaja null, no cero.",
  files: ["lib/v3/services/mcp-cost-summary.ts", "lib/v3/services/spend-ledger.ts"],
  notes:
    "Antes de #142 el scraping del cron no dejaba rastro de costo: no pasa por reserva de MCP. El ledger es POR EMPRESA y no por usuario porque el cron deduplica por empresa y el userId del lote es el del primer seguidor, arbitrario. Medido al escribir la migración: el 78% del gasto de IA registrado tenía workspace_id NULL y el filtro por workspace lo dejaba invisible; se resolvió leyendo ese bucket por `feature`. Queda pendiente, declarado en la migración, una columna `source` en ai_usage_log.",
})
addNodeAfter("db_ai_usage", {
  id: "db_apify_runs",
  label: "v3.apify_runs",
  zone: "v3",
  layer: 4,
  kind: "table",
  desc: "Ledger de corridas de Apify: costo real por corrida, por empresa y por origen (cron, explore, MCP).",
  tables: ["v3.apify_runs"],
  files: ["supabase/migrations/20260826203230_ledger_de_gasto_por_empresa.sql"],
  notes: "98 filas estimadas al 30-nov (reltuples). No incluye el alquiler mensual del actor, que es un costo fijo aparte.",
})
addEdge({ id: "e200", from: "svc_v3_mcp_tools", to: "svc_v3_cost", kind: "call", label: "get_cost_summary" })
addEdge({ id: "e201", from: "svc_v3_cost", to: "db_ai_usage", kind: "read" })
addEdge({ id: "e202", from: "svc_v3_cost", to: "db_apify_runs", kind: "rw" })
addEdge({ id: "e203", from: "svc_v3_jobs", to: "db_apify_runs", kind: "write", label: "spend-ledger por corrida" })
addEdge({ id: "e204", from: "api_mcp_explore", to: "db_apify_runs", kind: "write", label: "scraping de explore" })

// ═══════════════════════════════════════════════════════════════════════════
// Teléfonos (#147, #148, #149, #150)
// ═══════════════════════════════════════════════════════════════════════════
addNodeAfter("svc_v3_contacts", {
  id: "svc_v3_phones",
  label: "Teléfonos v3 (pedido + vuelta por webhook)",
  zone: "shared",
  layer: 3,
  kind: "service",
  desc: "request_contact_phones pide a Apollo solo para contactos con email verificado y cargo que matchea (5 créditos contra 1 del email) y NO espera: el reveal es asíncrono y entrega ~57% de las veces (80 de 141, medido). La vuelta llega por el webhook de Apollo, que desde #148 escribe el número en public.apollo_contacts_cache y el estado del pedido en v3.account_contacts.phone_status.",
  files: ["lib/v3/services/mcp-contact-phones.ts", "lib/v3/services/contact-phone-inbox.ts", "lib/shared/phone-status.ts"],
  notes:
    "Había tres vocabularios para phone_status y solo `not_requested` estaba en los dos CHECKs; el webhook escribe el de v2, así que el camino de vuelta no podía existir. #147 hizo que v3 hable el de v2 (not_requested · pending · received · not_available). Efecto colateral medido: mcp-contact-coverage contaba pendientes buscando 'processing', que nadie escribía, y daba 0 por construcción. El backfill 20260827190000 copió al caché compartido los teléfonos que v2 ya había pagado; #149 hace que el enrichment mire el caché antes de salir a Apollo.",
})
addEdge({ id: "e205", from: "svc_v3_mcp_tools", to: "svc_v3_phones", kind: "call", label: "request_contact_phones" })
addEdge({ id: "e206", from: "svc_v3_phones", to: "ext_apollo", kind: "call", label: "reveal de teléfono" })
addEdge({ id: "e207", from: "api_apollo_webhook", to: "svc_v3_phones", kind: "call", label: "receivePhoneForV3, antes de las salidas de v2" })
addEdge({ id: "e208", from: "svc_v3_phones", to: "db_apollo_cache", kind: "write", label: "el número" })
addEdge({ id: "e209", from: "svc_v3_phones", to: "db_account_contacts", kind: "write", label: "phone_status" })

const webhook = node("api_apollo_webhook")
webhook.zone = "shared"
webhook.desc =
  "Callback de Apollo autenticado por secreto en el path. Desde el 27-ago (#148) atiende a las DOS versiones: primero corre el camino v3 (receivePhoneForV3) y después las tres salidas de v2 sobre public.user_company_contacts; lo que hace v3 no depende del resultado de v2."
webhook.notes = "Pasó de zona v2 a shared por ese cambio: un error acá ahora afecta a los teléfonos de los dos mundos."

// ═══════════════════════════════════════════════════════════════════════════
// Apollo sobre colas sembradas (06d0c23..628ddb1, 934beef, #151, #154)
// ═══════════════════════════════════════════════════════════════════════════
const apollo = node("svc_apollo")
apollo.label = "Apollo (18 módulos)"
apollo.desc =
  "Search, enrich, organizations, cache por hash de query, validación de títulos, parsers y dominio. El pipeline de decisores salió a lib/shared/ el 21-ago; v2 quedó como wrapper. Desde el 26-ago el cliente pasa por lib/apollo/rate-limits.ts, y la lógica de enrichment de CATÁLOGO (bulk_enrich, dominio por nombre) se dibuja aparte en svc_apollo_catalog."

addNodeAfter("svc_apollo", {
  id: "svc_apollo_catalog",
  label: "Enrichment de catálogo por Apollo",
  zone: "shared",
  layer: 3,
  kind: "service",
  desc: "Escribe firmografía de Apollo sobre public.companies a partir de colas SEMBRADAS, nunca descubiertas: (a) organizations/bulk_enrich para empresas con website (1 crédito por cuenta resuelta), (b) organizations/search por nombre para las ~420k sin website (gratis, pero 400 llamadas/hora de cuota).",
  files: [
    "lib/apollo/org-enrichment-runner.ts",
    "lib/apollo/bulk-organizations.ts",
    "lib/apollo/company-writer.ts",
    "lib/apollo/rate-limits.ts",
    "lib/apollo/domain-lookup.ts",
    "lib/apollo/domain-lookup-runner.ts",
  ],
  notes:
    "Reglas de escritura en company-writer.ts: apollo_* siempre, columnas genéricas solo si están vacías, industry/is_public nunca. El costo se anota en public.apollo_api_calls; los fixes del 26-ago corrigieron que el ledger anotaba el enrichment en cero (sí cuesta), que las filas en error nunca volvían a la cola y no tenían tope de intentos, y que bulk_enrich no devuelve tecnologías y eso rompía la guarda del caché. El barrido de dominio cuenta su cuota leyendo apollo_api_calls, no un contador propio, así la reserva de 50 llamadas/hora sobrevive a llamadas manuales.",
})
addEdge({ id: "e210", from: "svc_apollo_catalog", to: "ext_apollo", kind: "call", label: "bulk_enrich / organizations/search" })
addEdge({ id: "e211", from: "svc_apollo_catalog", to: "db_companies", kind: "write", label: "company-writer" })

addNodeAfter("cron_v3_enrich_linkedin", {
  id: "cron_v3_apollo_org",
  label: "cron v3-apollo-org-enrichment (10m)",
  zone: "v3",
  layer: 2,
  kind: "cron",
  desc: "Drena v3.apollo_company_enrichment con status = 'pending', 100 dominios por corrida. La cola NO se llena sola: sembrarla es lo que autoriza el gasto, así que con la cola vacía corre y gasta cero.",
  files: ["app/api/cron/v3-apollo-org-enrichment/route.ts"],
  schedule: "*/10 * * * *",
  notes: "Al 30-nov la cola tiene 642 filas y 0 pendientes: hoy corre en vacío.",
})
addNodeAfter("cron_v3_apollo_org", {
  id: "cron_v3_apollo_domain",
  label: "cron v3-apollo-domain-lookup (PAUSADO)",
  zone: "v3",
  layer: 2,
  kind: "cron",
  desc: "Resolución de dominio por nombre contra organizations/search para las companies sin website. PAUSADO desde el 08-sep-2026 (#154): su entrada salió de vercel.json, que es lo único que Vercel mira. La ruta sigue en pie y se puede correr a mano con el secreto de cron (?dryRun=1&limit=N).",
  files: ["app/api/cron/v3-apollo-domain-lookup/route.ts"],
  schedule: "pausado (era */10 * * * *)",
  notes:
    "No cuenta en stats.crons, que refleja vercel.json. Cola al 30-nov: 420.753 filas, 397.234 en pending. A 350 llamadas/hora el barrido completo eran ~50 días; la pausa libera esa cuota para el trabajo manual. Reanudar = devolver la entrada a vercel.json y desplegar.",
})
addEdge({ id: "e212", from: "cron_v3_apollo_org", to: "svc_apollo_catalog", kind: "call" })
addEdge({ id: "e213", from: "cron_v3_apollo_domain", to: "svc_apollo_catalog", kind: "call", label: "pausado" })

addNodeAfter("db_apollo_cache", {
  id: "db_apollo_queues",
  label: "Colas de Apollo (v3) + ledger de llamadas",
  zone: "shared",
  layer: 4,
  kind: "table",
  desc: "Las dos colas sembradas del enrichment de catálogo, con su checkpoint, y public.apollo_api_calls, el ledger de cada llamada a Apollo con sus créditos estimados.",
  tables: ["v3.apollo_company_enrichment", "v3.apollo_domain_lookup", "public.apollo_api_calls"],
  files: [
    "supabase/migrations/20260826120000_apollo_enrichment_columnas_y_checkpoint.sql",
    "supabase/migrations/20260827205412_checkpoint_de_dominio_por_nombre.sql",
  ],
  risk: "Las dos colas de v3 NO tienen RLS y anon tiene SELECT/INSERT/UPDATE/DELETE sobre ellas (verificado el 30-nov; ver OPT-17). Sembrar la de enrichment es lo que autoriza gasto: un INSERT anónimo ahí es gasto de créditos.",
})
addEdge({ id: "e214", from: "svc_apollo_catalog", to: "db_apollo_queues", kind: "rw", label: "cola + checkpoint + ledger" })

// ═══════════════════════════════════════════════════════════════════════════
// Señal canónica e identidad de contacto (capa 1 / capa 2)
// ═══════════════════════════════════════════════════════════════════════════
addNodeAfter("svc_shared_news", {
  id: "svc_shared_canonical_signals",
  label: "Señal canónica (lib/shared)",
  zone: "shared",
  layer: 3,
  kind: "service",
  desc: "Una señal es (entrada de diccionario, persona), no una fila de signals. La misma persona scrapeada con el slug autogenerado de LinkedIn y con la vanity URL quedaba como dos contactos y dos chips ('Microsoft Intune 1' + 'Intune 1'). Lo usan el drawer de v2 y el panorama de señales de v3.",
  files: ["lib/shared/canonical-signals.ts", "lib/shared/linkedin-profile.ts"],
  notes:
    "Quinto inquilino de lib/shared/. Desde #146 el panorama de señales de v3 dejó de presentar una MUESTRA como censo.",
})
addEdge({ id: "e215", from: "ui_v2_bookmarks", to: "svc_shared_canonical_signals", kind: "call", label: "company-drawer" })
addEdge({ id: "e216", from: "svc_v3_signals", to: "svc_shared_canonical_signals", kind: "call" })

addNodeAfter("db_contacts", {
  id: "db_contact_identities",
  label: "Identidad de contacto (public + v3)",
  zone: "shared",
  layer: 4,
  kind: "table",
  desc: "public.contact_identities resuelve qué filas de contacts son la misma persona (slug de LinkedIn, nombre normalizado, teléfono); v3.contact_merges guarda cada fusión para poder revertirla.",
  tables: ["public.contact_identities", "v3.contact_merges"],
  files: [
    "supabase/migrations/20260825000000_contact_identity_resolution.sql",
    "supabase/migrations/20260825001000_contact_merge.sql",
  ],
  notes: "~1,49 M filas en contact_identities (reltuples, 30-nov), con RLS. v3.contact_merges: ~1.253 filas, SIN RLS y con escritura para anon (ver OPT-17).",
})
addEdge({ id: "e217", from: "svc_etl", to: "db_contact_identities", kind: "write", label: "process_contact_batch_internal" })

const etl = node("svc_etl")
etl.notes =
  "Fase 0 (12cd806, 25-ago): el pipeline dejó de perder y ensuciar identidad de empresas. Una sola normalización canónica (se borró normalize_company_name; company_core_name manda), merge_companies conserva enrichment e identidad, el ETL de vacantes ya no pisa identidad, previous_positions es aditivo y posted_at se parsea del payload (25.056 vacantes mal fechadas se repararon con public.job_posted_at_repair como bitácora reversible)."

const jobs = node("db_job_postings")
jobs.desc =
  "Vacantes: insumo del diccionario en v2 y de la interpretación en v3. Desde el 25-ago posted_at es la fecha real del aviso y nadie lee is_active, que nunca fue cierto: los conteos son HISTÓRICOS y el MCP lo dice."
jobs.tables = ["public.job_postings", "public.job_posted_at_repair"]

const dict = node("db_dictionary")
dict.desc =
  "Vendors, productos, procesos, jobs, matches y cache de patrones. Desde el 24-ago la taxonomía tiene tres ejes y los keywords admiten co-ocurrencia (contexto y exclusiones); un keyword pertenece a UNA entrada (keyword_ownership)."
dict.notes =
  "Tablas de reparación en v3, todas con RLS: dictionary_snapshot, keyword_ownership_plan/moves y signal_keyword_repairs (~140k filas). Queda en public el respaldo dictionary_backup_20260824 (82 filas) que dejó scripts/cleanup-dictionary-20260824.sql: sin lector y sin RLS (ver OPT-17 y DEAD-17)."

// ═══════════════════════════════════════════════════════════════════════════
// Workspace admin y cron de refresh
// ═══════════════════════════════════════════════════════════════════════════
const refresh = node("cron_v3_refresh")
refresh.label = "cron v3-refresh-accounts (15m, 06-11)"
refresh.schedule = "*/15 6-11 * * *"
refresh.desc =
  "Refresca el research de cuentas seguidas de forma escalonada. Desde el 26-ago excluye el workspace admin (lib/v3/admin-workspace.ts): sin eso, cada cuenta guardada para armar un informe entraría al ciclo mensual y gastaría IA para siempre."
refresh.notes = "El schedule del mapa decía '0 6,7,8 * * *' y era falso desde el 21-ago (af70086); corregido el 30-nov."
addEdge({ id: "e218", from: "cron_v3_refresh", to: "api_mcp_admin", kind: "read", label: "isAdminWorkspace: excluye" })

// Schedules que faltaban en el mapa (se completan desde vercel.json).
node("cron_v3_scrape_news").schedule = "*/30 * * * *"
node("cron_v3_scrape_jobs").schedule = "*/10 * * * *"
node("cron_v3_enrich_linkedin").schedule = "*/10 * * * *"

// ═══════════════════════════════════════════════════════════════════════════
// Rutas que no estaban en el mapa (preexistentes, 21-ago)
// ═══════════════════════════════════════════════════════════════════════════
const imports = node("svc_v3_imports")
imports.files = ["lib/v3/services/account-import.ts", "app/actions/v3/account-imports.ts", "app/api/v3/account-imports/blob-upload/route.ts"]
imports.notes =
  "El archivo sube directo browser → Vercel Blob con un token que emite app/api/v3/account-imports/blob-upload (requireSuperadmin), mismo patrón que /api/ingest/blob-upload de v2."

addNodeAfter("api_v3_research_batch", {
  id: "api_v3_admin_country",
  label: "POST /api/v3/admin/normalize-country-phase5",
  zone: "shared",
  layer: 2,
  kind: "route",
  desc: "Normalización de país con IA para los ~500 valores sin mapeo (fase 5 de scripts/430_NORMALIZE_COUNTRY_GUIDE.md). Uso manual; NO está en vercel.json.",
  files: ["app/api/v3/admin/normalize-country-phase5/route.ts"],
  risk: "Escribe sobre public.companies con createClient crudo y su propio chequeo de auth: compara `Bearer ${CRON_SECRET || API_SECRET}` con startsWith en vez de pasar por assertCron. No verificado si sigue en uso; si fue de una sola vez, es candidata a borrarse.",
})
addEdge({ id: "e219", from: "api_v3_admin_country", to: "db_companies", kind: "write", label: "country_normalized" })

// ═══════════════════════════════════════════════════════════════════════════
// Landing (#165) y núcleo de empresas
// ═══════════════════════════════════════════════════════════════════════════
const landing = node("ui_v2_landing")
landing.desc =
  "Home pública con estadísticas precalculadas. Desde el 26-nov (#165) presenta a ASCI como servidor MCP, con tipografía y logos nuevos; public/llms.txt y llms-full.txt se reescribieron en el mismo PR."
landing.files = ["app/(landing)/page.tsx", "app/(landing)/layout.tsx", "app/opengraph-image.tsx", "public/llms.txt", "public/llms-full.txt"]

cp("cp_companies").desc =
  "532.083 empresas (count al 30-nov; eran ~488k en el mapa y 514.269 en la nota de CLAUDE.md). v3 la referencia desde muchos módulos y le agregó hq_country_iso; desde el 26-ago también la escriben los dos enrichments de Apollo (svc_apollo_catalog)."
cp("cp_companies").nodes = ["db_companies", "svc_v3_resolver", "svc_v3_accounts", "svc_db_direct", "svc_apollo_catalog"]

cp("cp_apollo").desc =
  "v3 lee el cache que v2 ya pagó antes de llamar al proveedor, y también escribe en él: los decisores del bookmark de v3 y el tab de prospectos de v2 son el MISMO módulo (lib/shared/apollo-decision-makers.ts). Desde el 27-ago los teléfonos también: el webhook escribe el número en apollo_contacts_cache para v3 y en user_company_contacts para v2, y el backfill copió al caché los que v2 ya había pagado."
cp("cp_apollo").nodes = ["db_apollo_cache", "svc_apollo", "svc_shared_apollo_dm", "svc_v3_phones", "api_apollo_webhook"]

// ═══════════════════════════════════════════════════════════════════════════
// Flujos nuevos
// ═══════════════════════════════════════════════════════════════════════════
addFlow({
  id: "f_mcp_batch_report",
  name: "Informe sobre una lista de cuentas (MCP admin)",
  version: "v3",
  trigger: "Alguien del equipo pide desde un cliente MCP un informe sobre la lista de un cliente",
  desc: "Una autorización para el lote entero en vez de N confirmaciones, y el entregable fuera del chat. Cierra siempre con el costo declarado.",
  steps: [
    { n: 1, nodeId: "api_mcp_admin", edgeId: "e193", detail: "Handshake: la credencial tiene que ser unrestricted." },
    { n: 2, nodeId: "svc_v3_mcp_tools", edgeId: "e194", detail: "screen_account_list cruza la lista contra los términos en una llamada." },
    { n: 3, nodeId: "svc_v3_mcp_batch", edgeId: "e196", detail: "estimate_batch: una cotización y un batchPlanHash; create_batch_job con ese hash." },
    { n: 4, nodeId: "db_research_jobs", edgeId: "e198", detail: "El lote son research_jobs; el watchdog levanta lo que se cuelgue." },
    { n: 5, nodeId: "db_mcp_batches", edgeId: "e199", detail: "create_export deja el archivo en Storage y devuelve una URL firmada de 24 h." },
    { n: 6, nodeId: "svc_v3_cost", edgeId: "e200", detail: "get_cost_summary con el batchJobId: IA medida, Apollo estimado, Apify medido." },
  ],
})
addFlow({
  id: "f_phone_v3",
  name: "Teléfono pedido desde v3",
  version: "shared",
  trigger: "request_contact_phones desde el MCP",
  desc: "Asíncrono por diseño: la tool pide y termina; el número llega (o no, ~43% de las veces) por el webhook que comparten v2 y v3.",
  steps: [
    { n: 1, nodeId: "svc_v3_mcp_tools", edgeId: "e205", detail: "Solo contactos con email verificado y cargo que matchea; se saltean los que ya tienen número." },
    { n: 2, nodeId: "svc_v3_phones", edgeId: "e206", detail: "Pedido de reveal a Apollo; phone_status = pending." },
    { n: 3, nodeId: "api_apollo_webhook", edgeId: "e207", detail: "Apollo llama al webhook; el camino v3 corre antes que las salidas de v2." },
    { n: 4, nodeId: "db_apollo_cache", edgeId: "e208", detail: "El número va al caché compartido, no a la fila del workspace." },
    { n: 5, nodeId: "db_account_contacts", edgeId: "e209", detail: "phone_status = received / not_available; se lee con get_company_contacts." },
  ],
})
addFlow({
  id: "f_apollo_catalog",
  name: "Enrichment de catálogo por Apollo (cola sembrada)",
  version: "shared",
  trigger: "Cron cada 10 min, sobre filas que alguien sembró a mano",
  desc: "El trabajo no se descubre, se siembra: autorizar gasto es un INSERT en la cola. Con la cola vacía, el cron gasta cero.",
  steps: [
    { n: 1, nodeId: "cron_v3_apollo_org", edgeId: "e212", detail: "assertCron, lock y presupuesto de 45 s." },
    { n: 2, nodeId: "db_apollo_queues", edgeId: "e214", detail: "Toma hasta 100 pendientes; corta antes si la cuota queda por debajo del margen." },
    { n: 3, nodeId: "ext_apollo", edgeId: "e210", detail: "organizations/bulk_enrich en tandas de 10." },
    { n: 4, nodeId: "db_companies", edgeId: "e211", detail: "company-writer: apollo_* siempre, genéricas solo si están vacías." },
  ],
})

// ═══════════════════════════════════════════════════════════════════════════
// PASO 2 — re-verificación de hallazgos abiertos
// ═══════════════════════════════════════════════════════════════════════════

// OPT-05: la tabla siguió creciendo.
const o5 = opt("OPT-05")
o5.title = "EMPEORÓ: cron_executions sigue sin retención y ya pesa 824 MB"
o5.evidence = [
  "public.cron_executions: relrowsecurity = true, ~2,11 M filas (reltuples) y 824 MB con índices, la más vieja del 19-ene-2026 (medido el 30-nov)",
  "cleanup_old_import_data no la referencia; solo la mencionan la baseline, la migración de RLS y scripts/105",
]
o5.finding =
  "La mitad de seguridad está hecha (RLS desde la migración 20260818220610; la evidencia anterior decía relrowsecurity=false y eso ya era falso). La de datos empeoró: el mapa del 24-ago hablaba de ~1,3 M filas y hoy son ~2,1 M, sin una sola borrada desde enero, con dos crons por minuto y cuatro cada 10 minutos escribiendo."
o5.fix =
  "Igual que antes, pero más urgente: retención (por ejemplo 14 días) dentro de cleanup_old_import_data o en un cron propio, borrando por lotes para no pelear con el timeout de 8 s de PostgREST (ver OPT-11)."

// OPT-06: conteo re-medido.
const o6 = opt("OPT-06")
o6.title = "12 archivos instancian createClient crudo y saltean los helpers de Supabase"
o6.evidence = [
  "12 archivos con createClient( importado de @supabase/supabase-js fuera de lib/supabase/ (30-nov)",
  "app/actions/dictionary.ts, 8 rutas de cron (incluidas las dos de Apollo nuevas), app/api/ingest/upload, app/api/landing-stats, app/api/v3/admin/normalize-country-phase5",
  "otros 5 archivos importan solo tipos (SupabaseClient, User): no cuentan",
]
o6.finding =
  "12 archivos instancian createClient crudo. El número no es comparable uno a uno con el '13' anterior —esa cuenta incluía components/v3/navbar.tsx, que solo importa el TIPO User y crea el cliente con el helper—, pero la tendencia es clara: los dos crons de Apollo del 26 y 27-ago copiaron el patrón. Sigue sin haber una regla que lo impida."

// OPT-07: resuelta a medias por #139.
const o7 = opt("OPT-07")
o7.title = "PARCIAL: estándar y admin comparten factory; Explore y Perfiles siguen con su copia"
o7.evidence = [
  "app/api/v3/mcp/server/[transport]/route.ts y app/api/v3/mcp/admin/[transport]/route.ts: 33 y 41 líneas, ambas sobre createV3McpHandler (lib/v3/mcp-server-tools.ts)",
  "app/api/v3/mcp/explore/[transport]/route.ts (499 líneas) y profiles/[transport]/route.ts (307) siguen con createMcpHandler + withMcpAuth propios",
]
o7.finding =
  "#139 (26-ago) hizo para el estándar exactamente lo que pedía el fix: el andamiaje (transporte, auth, cuota, auditoría, nextAction) y las 45 tools quedaron en lib/v3/mcp-server-tools.ts, y el admin lo reusa pasando solo su perfil y su texto. Explore y Perfiles no se migraron: siguen siendo dos copias del bloque. Y el factory es un archivo de ~690 líneas que concentra lo que antes concentraba la ruta."
o7.fix =
  "Migrar Explore y Perfiles a createV3McpHandler (o a un factory hermano si sus scopes no encajan) y, aparte, partir las registraciones de mcp-server-tools.ts por dominio. El primer arreglo de errores que se haga sobre el factory ya no hay que repetirlo en el admin, pero sí en esas dos rutas."

// OPT-08: sigue igual, verificado.
opt("OPT-08").evidence = [
  "v3.mcp_request_logs",
  "lib/v3/mcp-auth.ts:58-61 cuenta el 429 con .is('tool_name', null)",
  "lib/v3/mcp-server-tools.ts:672 escribe la fila de transporte con tool_name null a propósito",
]

// OPT-13: la evidencia citada no existía.
const o13 = opt("OPT-13")
o13.evidence = [
  "412 llamadas a .schema(\"v3\") en app/ y lib/ (30-nov), sin helper ni cliente pre-apuntado al schema",
  "CORREGIDO: la cita anterior (app/actions/v3/csv-import.ts:285,324) apuntaba a un archivo que ya no existía en el commit 1a7ee0c",
]
o13.finding =
  "El acceso a v3 depende de recordar .schema('v3') en cada consulta: hoy son 412 lugares. El ejemplo que citaba el mapa (csv-import.ts mezclando .from('csv_imports') con y sin schema) no se pudo re-verificar porque el archivo no existe; el riesgo estructural sigue igual."

// DEAD-12: una de las dos tablas ganó lector.
const d12 = dead("DEAD-12")
d12.title = "Tabla de v3 sin lector: bookmark_dedupe_log (dictionary_term_suggestions ya tiene)"
d12.evidence = [
  "v3.bookmark_dedupe_log: ~21 filas, sin RLS, ningún .from() en app/ ni lib/ (30-nov)",
  "v3.dictionary_term_suggestions: la lee y escribe lib/v3/services/dictionary.ts:304-325 desde b7bc862 (24-ago)",
]
d12.finding =
  "dictionary_term_suggestions dejó de ser código muerto: el flujo de sugerencias de términos del diccionario la usa desde el lote de CRM y productividad. bookmark_dedupe_log sigue sin lector en el código."

// Hallazgos re-verificados sin cambios (se deja constancia de la fecha).
for (const id of ["DEAD-03", "DEAD-04", "DEAD-05", "DEAD-09", "DEAD-10", "DEAD-13"]) {
  dead(id).verification = (dead(id).verification || "").replace(/ Re-verificado el 30-nov-2026:.*$/, "") +
    " Re-verificado el 30-nov-2026: el archivo sigue existiendo y sigue sin importadores."
}
dead("DEAD-11").verification =
  (dead("DEAD-11").verification || "").replace(/ NO re-verificado el 30-nov-2026.*$/, "") +
  " NO re-verificado el 30-nov-2026: requiere listar las variables del proyecto en Vercel. En el código no hay ninguna referencia a WEBHOOL."

// ═══════════════════════════════════════════════════════════════════════════
// Hallazgos nuevos
// ═══════════════════════════════════════════════════════════════════════════
addOpt({
  id: "OPT-17",
  title: "Cinco tablas expuestas por la API sin RLS, con escritura para anon",
  severity: "critica",
  area: "seguridad",
  evidence: [
    "Supabase Security Advisor, lint rls_disabled_in_public, nivel ERROR (30-nov-2026)",
    "public.company_news_scrapes, public.dictionary_backup_20260824, v3.contact_merges, v3.apollo_company_enrichment, v3.apollo_domain_lookup",
    "information_schema.role_table_grants: anon y authenticated con SELECT, INSERT, UPDATE, DELETE, TRUNCATE sobre las cuatro verificadas (backup, contact_merges y las dos colas)",
  ],
  finding:
    "Cuatro de las cinco se crearon entre el 24 y el 27-ago sin ENABLE ROW LEVEL SECURITY, y Supabase les concede por defecto todos los privilegios a anon y authenticated. La quinta, company_news_scrapes, es del 21-ago y el mapa anterior no lo había detectado. La pasada de RLS del 18-ago (#98-#99) cerró las que existían entonces; las tablas nuevas no heredan ese cierre.",
  why:
    "Con la anon key, que es pública, cualquiera puede leer y modificar estas tablas por PostgREST. Las más graves: v3.apollo_company_enrichment es una cola cuya siembra AUTORIZA gasto de créditos de Apollo (un INSERT anónimo es gasto), v3.contact_merges es la bitácora que permite revertir fusiones de contactos, y v3.apollo_domain_lookup tiene 420k filas de trabajo pendiente que un DELETE borra.",
  fix:
    "No se arregla desde el mapa. Propuesto: ALTER TABLE ... ENABLE ROW LEVEL SECURITY en las cinco (las escribe service_role, que ignora RLS, así que no hacen falta policies) y REVOKE ALL a anon/authenticated; el respaldo del diccionario, borrarlo o moverlo fuera de public. Para que no vuelva a pasar: un check en CI que falle si una migración crea una tabla en public o v3 sin ENABLE ROW LEVEL SECURITY.",
})

addDead({
  id: "DEAD-17",
  title: "lib/apollo/usage-stats.ts sin importadores",
  severity: "baja",
  loc: 116,
  evidence: ["lib/apollo/usage-stats.ts (116 loc, 06d0c23 y fcf40a4, 26-ago)", "grep de 'usage-stats' en app/, lib/, components/, scripts/ y tests: 0 resultados"],
  finding:
    "Cliente de GET /usage_stats/api_usage_stats, la cuota REAL de la cuenta de Apollo. Su cabecera dice que es la única fuente para reconciliar los créditos que anotamos en apollo_api_calls con los que Apollo cobra, pero nada lo llama.",
  verification: "Grep del módulo en todo el repo el 30-nov-2026.",
  recommendation:
    "No borrar sin preguntar: puede haberse usado a mano para calibrar rate-limits.ts. Si se quiere la reconciliación que promete, conectarlo a get_cost_summary o a un script; si no, borrarlo.",
})

addDead({
  id: "DEAD-18",
  title: "public.dictionary_backup_20260824: respaldo de un solo uso que quedó en la base",
  severity: "media",
  loc: 0,
  evidence: ["public.dictionary_backup_20260824 (82 filas)", "lo crea scripts/cleanup-dictionary-20260824.sql; ningún lector en el código"],
  finding:
    "Respaldo previo a la limpieza del diccionario del 24-ago. Cumplió su función y quedó en el schema expuesto, sin RLS.",
  verification: "Conteo y grants consultados en la base el 30-nov-2026; grep del nombre en el repo.",
  recommendation: "Borrarla, o moverla a un schema no expuesto si se quiere conservar. Es la parte más fácil de OPT-17.",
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
const dups = (arr, what) => {
  const d = arr.map((x) => x.id).filter((id, i, a) => a.indexOf(id) !== i)
  if (d.length) errs.push(`${what} duplicados: ${d.join(", ")}`)
}
dups(j.nodes, "nodos")
dups(j.edges, "aristas")
dups(j.flows, "flujos")
dups(j.contactPoints, "contactPoints")
dups(j.optimizations, "optimizations")
dups(j.deadCode, "deadCode")

const expectedKeys = ["meta", "nodes", "edges", "flows", "contactPoints", "optimizations", "deadCode"]
if (Object.keys(j).join() !== expectedKeys.join()) errs.push(`claves de nivel superior alteradas: ${Object.keys(j).join(", ")}`)

if (errs.length) {
  console.error("VALIDACION FALLIDA, no se escribe nada:")
  for (const e of errs) console.error("  -", e)
  process.exit(1)
}

writeFileSync(PATH, JSON.stringify(j, null, 2) + "\n")
console.log("OK. Claves:", Object.keys(j).join(", "))
console.log(
  `nodes ${before.nodes} -> ${j.nodes.length} | edges ${before.edges} -> ${j.edges.length} | ` +
    `flows ${before.flows} -> ${j.flows.length} | contactPoints ${before.cps} -> ${j.contactPoints.length} | ` +
    `optimizations ${before.opts} -> ${j.optimizations.length} | deadCode ${before.dead} -> ${j.deadCode.length}`,
)
console.log("Integridad referencial: sin referencias rotas ni ids duplicados.")
