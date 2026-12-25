# Playwright + TypeScript QA framework demo

[![tests](https://github.com/dara135/playwright-qa-framework-demo/actions/workflows/tests.yml/badge.svg)](https://github.com/dara135/playwright-qa-framework-demo/actions/workflows/tests.yml)
[Live test reports (Allure + Playwright)](https://dara135.github.io/playwright-qa-framework-demo/)

A compact, production-style test automation framework: **UI + API + DB** checks in one suite,
running against a small **system under test** (Express + PostgreSQL) that ships with the repo,
so everything runs with one command and no external dependencies.

## What it demonstrates

| Area | How |
|---|---|
| Hybrid tests | Data is prepared via API, the action happens in the UI, the result is verified in API **and** PostgreSQL (`tests/e2e`) |
| API testing | Typed `ApiClient`, status codes, **contract validation with Zod** (strict schemas catch renamed/extra fields) |
| Test design | Boundary values and equivalence classes (quantity 0/1/100/101, wrong types), data-driven tests |
| DB verification | `Db` helper as an independent oracle: the API can return 200 and still persist wrong data |
| Security checks | Missing/forged token, SQL injection attempt on login, **IDOR** (user B cannot read or cancel user A's order) |
| Concurrency | 10 parallel orders for an item with 3 in stock: exactly 3 succeed, stock never goes negative |
| UI | Page Object Model, user-facing locators (`getByRole`, `getByLabel`), login via API token to keep UI tests fast |
| Fixtures | `test.extend` with test- and worker-scoped fixtures (API client, auth token, DB connection, pages) |
| Reporting | Allure and Playwright HTML reports; trace, screenshot and video kept on failure; every API/DB call is a report step |
| CI/CD | GitHub Actions: PostgreSQL service container, typecheck, tests as a quality gate on every PR, reports published to GitHub Pages |

## Structure

```
app/                 system under test: REST API (orders, auth) + one-page UI
scripts/start-app.ts starts PostgreSQL (embedded locally, service container in CI) and the app
src/
  api/ApiClient.ts   typed API client, each request is a report step
  db/Db.ts           read-only DB checks
  pages/             Page Objects
  fixtures/          Playwright fixtures
  schemas/           Zod API contracts
  data/              seeded test data
tests/
  api/               auth and orders API tests
  ui/                login and orders UI tests
  e2e/               hybrid API -> UI -> DB scenario
```

## Run locally

Requires Node.js 20+. PostgreSQL is downloaded as an npm package (embedded-postgres), Docker is not needed.

```bash
npm ci
npx playwright install chromium
npm test                 # all projects: api, ui, e2e
npm run test:api         # one project
npm run report           # open the Playwright HTML report
npm run allure:generate  # build the Allure report (needs Java)
```

The app and database start automatically (`webServer` in `playwright.config.ts`) and are re-seeded on every run.
To run against an already deployed environment: `BASE_URL=https://... DATABASE_URL=postgres://... npm test`.

---

**Кратко по-русски.** Демонстрационный фреймворк автотестов на Playwright + TypeScript: гибридные UI + API + DB сценарии,
контрактные проверки API (Zod), тест-дизайн (граничные значения, классы эквивалентности), проверки безопасности (IDOR, SQL-инъекция,
поддельный токен), тест на конкурентные запросы, Page Object, фикстуры, Allure-отчёт и CI в GitHub Actions с PostgreSQL как quality gate.

Author: Darkhan Bainiyazov, Senior SDET / QA Automation Engineer - [LinkedIn](https://www.linkedin.com/in/darkhan-bainiyazov-925127151)
