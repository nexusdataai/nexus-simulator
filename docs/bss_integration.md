# BSS product simulators — integration (OAuth)

Each of the **13** BSS atlas subsystems exposes OAuth-style endpoints under:

`POST /api/v1/bss-simulator/subsystems/{slug}/oauth/...`

## Practice credentials

| Field | Value |
|-------|--------|
| `client_id` | `bss-sim-{slug}` or `salesforce-simulator-client` |
| `client_secret` | `sim-secret` |
| Direct `access_token` | `sim-access-token` |
| Direct `refresh_token` | `sim-refresh-token` |
| Auth code (browser flow) | `sim-auth-code` |

## Endpoints (all slugs)

- `GET /oauth/authorize` — redirects with `sim-auth-code`
- `POST /oauth/token` — `authorization_code` or `refresh_token`
- `POST /oauth/init` — authorize URL helper
- `POST /oauth/exchange-code`
- `POST /oauth/save-direct-tokens` — Revup simulator mode
- `GET /oauth/connectivity` — token + seeded artifact counts
- `DELETE /oauth/revoke`

## Protected data (Bearer required)

- `GET /subsystems/{slug}/tables/{table_name}`
- `GET /subsystems/{slug}/files/{path}`
- `GET /subsystems/{slug}/streams/{topic}/sample`
- CRM Salesforce shim: `GET .../services/data/v59.0/sobjects/Account/{id}`

## Consumers

- **Revup:** connector UI + backend proxy to `BSS_{SLUG}_SIMULATOR_URL` (subsystem base URL).
- **Ontology:** ingest tables/files/streams with Bearer; TMF mapping stays in ontology.

Subsystem registry (core objects, scopes): `nexus_simulator/plugins/bss_subsystems.py`.

## Core-object matrix (Salesforce-shaped)

### CRM / customer master (`crm_customer_master`)

| Core object | Table |
|-------------|--------|
| Customer | `Account` |
| Billing account | `BillingAccount__c` |
| Contact | `Contact` |
| Account–contact | `AccountContactRelation` |
| Segment | `Segment__c` (+ `Account.Segment__c`) |
| Tenure / KYC | `Account.Tenure_Months__c`, `Account.KYC_Status__c`, `KYC_Check__c` |
| Hierarchy | `Account.ParentId` (Household record type) |

File: `incoming/bss/crm/customer_extract.csv`. Stream: `crm.account.updated`.

### Product catalog (`product_catalog`)

| Core object | Table |
|-------------|--------|
| Spec / offer | `Product2` |
| Catalog | `vlocity_cmt__Catalog__c` |
| Catalog membership | `vlocity_cmt__CatalogProductRelationship__c` |
| Bundle | `vlocity_cmt__ProductChildItem__c` |
| List price | `Pricebook2`, `PricebookEntry` |
| Recurring price | `vlocity_cmt__PriceList__c`, `vlocity_cmt__PriceListEntry__c` |
| Eligibility | `vlocity_cmt__Rule__c` |

File: `incoming/bss/catalog/catalog_snapshot.json`.

### Subscriptions / installed base (`subscriptions_installed_base`)

Salesforce Communications Cloud **Asset** inventory (FDE product dictionary: Postpaid 299, Prepaid Shabab, Business 799, StreamPlus, handsets). Practice volume: **≥ 2,000** `Asset` rows.

| Core object | Table |
|-------------|--------|
| Installed product | `Asset` |
| Bundle / add-on / device | `AssetRelationship`, `Asset.ParentId` |
| Agreement | `Contract` |
| Subscription | `vlocity_cmt__Subscription__c` |
| MSISDN / IMSI / IMEI / ICCID | `vlocity_cmt__AttributeAssignment__c` |

File: `incoming/bss/subscriptions/installed_base_extract.csv`. Stream: `crm.asset.updated`.