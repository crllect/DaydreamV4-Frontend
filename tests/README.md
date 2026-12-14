# Tests

Run `bun run test` for the frontend shell, internal-page bridge, navigation, protocol, and alias
checks. Browser tests use Playwright Chromium (`bunx playwright install chromium`).

Run a single test with `node --test tests/integration/frontend-shell.test.mjs`. The shell test
checks onboarding, settings, tabs, local UI persistence, and that external navigation starts no
network request or worker.

The proxy implementation and its tests have been removed. Styling fixtures remain in `styling/`.
