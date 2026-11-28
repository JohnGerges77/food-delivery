# Storefront performance V2

The shared storefront layout renders the navbar and theme scope. The resolved route owns its footer. During a Classic Home catalog wait, the loading boundary can render the same hero geometry with the footer outside the fallback. Other route fallbacks reserve a viewport of content. A failed Classic hero image retains its original responsive space.

## Catalog and ordering

Home and Menu share a 30-second server catalog cache keyed by tenant slug and locale. A cache miss uses the public `/catalog` endpoint, which resolves the active tenant once and reads categories, the first product page, up to five featured products, and the selected hero product. Further category pages use the existing paginated route. The catalog aggregation applies the same active category, tenant, product and variant visibility filters as the product listing.

Storefront layouts and routes request fresh Restaurant state with `includeHero=false`, which lets the navbar and known Classic hero use live branding and ordering data without waiting for hero-product lookups. The prior Restaurant and paginated API forms remain available. Product Details retains its direct lookup. Cart and Checkout use fresh Restaurant entitlement state. The existing order-creation transaction revalidates Online Ordering and reads current database prices.

## Timing field meanings

Read-only health and catalog responses include fixed-name `Server-Timing` fields. The first measured request and selected slow requests also emit a bounded JSON timing record. Only route kinds, numeric status and elapsed times are logged.

| Field | What it measures |
| --- | --- |
| `module_age` | Time since the timing module initialized, on the first measured request. Use Vercel Runtime Logs for the platform cold-start interval. |
| `app_init`, `express` | Express application creation and middleware dispatch through entry to the public router or health handler. |
| `db_ready`, `mongo_connect`, `index_readiness` | Total readiness gate and any connect or index-inspection wait on this request. The waits are included within `db_ready`. |
| `mongo_socket_ready`, `mongo_pool` | Observed MongoDB driver socket initialization and pool checkout durations. Socket initialization can include TCP, TLS and authentication. SRV DNS and TLS do not have independent timings here. |
| `restaurant`, `categories`, `products`, `hero`, `product`, `category` | Wall time spent in each public read operation. Some operations run concurrently. |
| `mongo_wire` | Sum of observed command round trips, which include the network and server work. |
| `odm_driver`, `dto` | Per-read wall time outside observed commands and pool checkout, and synchronous public DTO mapping. The residual includes Mongoose, BSON and driver processing and scheduling. |
| `serialize`, `response_ready`, `total` | Express JSON serialization, entry to the response write, and entry to response finish. Total is available in the sampled runtime log. |

Index readiness still checks every required index against the verified database and blocks on missing or conflicting definitions. It now reads independent collections concurrently. In-flight connections and index inspections are still shared per instance and the inspection result is reused only for the same verified database handle.

The Vercel MongoDB pool permits up to five simultaneous connection initializations, matching its existing five-connection pool limit. This reduces queueing while the independent index reads start. The limit does not increase the pool's maximum connection count.
