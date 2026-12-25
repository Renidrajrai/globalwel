# Endpoint Index

The active Express mounts expose 57 explicit router operations plus the public GET /api/health liveness check, which returns an object with ok set to true. Generic resource paths expand according to [[Resource Permissions]]. Browse [[Requests and Permissions]] for the middleware order and error handling.

| Method | Mounted path | Contract |
| --- | --- | --- |
| POST | `/api/auth/login` | [[Authentication API]] |
| GET | `/api/auth/me` | [[Authentication API]] |
| POST | `/api/auth/logout` | [[Authentication API]] |
| GET | `/api/admin/users` | [[Administration API]] |
| POST | `/api/admin/users` | [[Administration API]] |
| PATCH | `/api/admin/users/:id` | [[Administration API]] |
| GET | `/api/intake/options` | [[Intake API]] |
| POST | `/api/intake/candidates` | [[Intake API]] |
| POST | `/api/intake/passport-lookup` | [[Intake API]] |
| POST | `/api/intake/candidates/:id/passports` | [[Intake API]] |
| PATCH | `/api/intake/candidates/:id/passports/:passportId` | [[Intake API]] |
| GET | `/api/intake/candidates/:id/passports` | [[Intake API]] |
| POST | `/api/intake/applications` | [[Intake API]] |
| GET | `/api/intake/applications/:id` | [[Intake API]] |
| POST | `/api/intake/applications/:id/select-posting` | [[Intake API]] |
| PATCH | `/api/intake/applications/:id/status` | [[Intake API]] |
| POST | `/api/intake/applications/:id/documents` | [[Intake API]] |
| POST | `/api/intake/applications/:id/candidate-documents` | [[Intake API]] |
| GET | `/api/intake/interviews` | [[Intake API]] |
| POST | `/api/intake/applications/:id/interviews` | [[Intake API]] |
| PATCH | `/api/intake/interviews/:id` | [[Intake API]] |
| PUT | `/api/intake/applications/:id/deployment` | [[Intake API]] |
| GET | `/api/catalogue/options` | [[Catalogue API]] |
| POST | `/api/catalogue/links` | [[Catalogue API]] |
| POST | `/api/catalogue/agencies/:id/companies` | [[Catalogue API]] |
| GET | `/api/catalogue/links/history` | [[Catalogue API]] |
| PATCH | `/api/catalogue/links/:id` | [[Catalogue API]] |
| POST | `/api/catalogue/demands/with-postings` | [[Catalogue API]] |
| GET | `/api/catalogue/demands/:id` | [[Catalogue API]] |
| GET | `/api/catalogue/demands/:id/postings` | [[Catalogue API]] |
| GET | `/api/catalogue/postings/available` | [[Catalogue API]] |
| POST | `/api/catalogue/postings/:id/price-versions` | [[Catalogue API]] |
| GET | `/api/catalogue/postings/:id/price-versions` | [[Catalogue API]] |
| POST | `/api/files` | [[Files API]] |
| GET | `/api/files/:id` | [[Files API]] |
| POST | `/api/finance/payment-plan-templates/:id/activate` | [[Finance API]] |
| POST | `/api/finance/applications/:id/payment-plan` | [[Finance API]] |
| POST | `/api/finance/installments/:id/trigger` | [[Finance API]] |
| POST | `/api/finance/payments` | [[Finance API]] |
| POST | `/api/finance/additional-charges` | [[Finance API]] |
| PATCH | `/api/finance/additional-charges/:id` | [[Finance API]] |
| POST | `/api/finance/settlements` | [[Finance API]] |
| PUT | `/api/finance/settlements/:id` | [[Finance API]] |
| POST | `/api/finance/settlements/:id/approve` | [[Finance API]] |
| POST | `/api/finance/refund-payments` | [[Finance API]] |
| POST | `/api/finance/commissions` | [[Finance API]] |
| POST | `/api/finance/commissions/:id/payments` | [[Finance API]] |
| POST | `/api/finance/company-expenses` | [[Finance API]] |
| GET | `/api/finance/application/:id` | [[Finance API]] |
| GET | `/api/finance/accounts` | [[Finance API]] |
| GET | `/api/finance/transactions` | [[Finance API]] |
| POST | `/api/finance/company-expenses/:id/charge` | [[Finance API]] |
| GET | `/api/finance/export` | [[Finance API]] |
| GET | `/api/finance/overview` | [[Finance API]] |
| GET | `/api/analytics/summary` | [[Analytics API]] |
| GET | `/api/analytics/search` | [[Analytics API]] |
| GET | `/api/analytics/application-performance` | [[Analytics API]] |
| PATCH | `/api/resource/demands/:id/lifecycle` | [[Resource API]] |
| GET | `/api/resource/:name` | [[Resource API]] |
| GET | `/api/resource/:name/:id` | [[Resource API]] |
| POST | `/api/resource/:name` | [[Resource API]] |
| PATCH | `/api/resource/:name/:id` | [[Resource API]] |

## Source references

[app.ts](<../../api/src/app.ts>) · [api.ts](<../../web/src/lib/api.ts>)
