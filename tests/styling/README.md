# Styling integrity

Run `bun run test:styles` for the complete suite, `bun run test:styles:source` for fast
source/compiler checks, or `bun run test:styles:browser` for production rendering and development
HMR. These tests are permanent regression coverage.

Browser checks use Playwright Chromium. Install it with `bunx playwright install chromium`, or set
`STYLING_CHROMIUM_EXECUTABLE_PATH` to an installed Chrome/Chromium binary. The existing
`RPC_CHROMIUM_EXECUTABLE_PATH` variable also works. A missing browser fails the suite; browser tests
are never silently skipped.

## Source rules

`policy.mjs` owns explicit limits. They are reviewed budgets, not a generated snapshot that
automatically accepts whatever the current source contains.

- Up to two copies of a block containing at least four consecutive declarations are allowed across
  the entire source tree. A third copy fails with file/line locations and the repeated declarations.
- Six consecutive declarations repeated inside otherwise different blocks have the same two-copy
  limit. Short idioms such as `display: flex` plus a gap do not trigger duplication failures.
- Declaration order and values remain significant. Ordered CSS fallbacks are legal. Repeating the
  same property/value in one consecutive declaration run is an error. Includes and Sass assignments
  separate effects; shared mixins can intentionally change a value before it is restored.
- Comments and ordinary formatting do not hide repetition; quoted string contents remain
  significant. Source analysis uses an SCSS AST rather than counting matching text lines.
- A selector cannot be declared twice in the same scope. Separate media scopes remain legal. Keep
  each module within 500 lines and five nested rule levels.
- New `!important` declarations fail outside the existing drag and reduced-motion owners. Existing
  owners have explicit counts, not unlimited exemptions.
- Legacy imports, `@extend`, wildcard module namespaces, broad transitions, and viewport-width
  breakpoints fail.

The analyzer has positive and negative fixtures proving that these guards reject regressions without
rejecting short idioms, strings, or fallback order.

## Compiler and loading contracts

Every SCSS file must compile independently without warnings and be reachable from a real stylesheet
entry. Shared tokens and mixins emit no CSS by themselves. Tests verify runtime metric exports,
group colors, animation property registration, both reduced-motion preference paths, selector
complexity, and raw/gzip/selector budgets for each loading entry. Sass compilation uses one
persistent embedded compiler per test process.

Entry budgets allow roughly 10–15% growth over the restored SCSS implementation. The initial new-tab
entry must stay below 15 kB and cannot import browser shell, Settings, bookmarks manager, or toolbar
editor styles. Deferred views retain those dependencies. Dependency checks use Sass's actual
loaded-module graph.

When changing a budget, explain the feature cost and inspect generated CSS. Prefer extracting a
shared policy, removing accidental duplication, or fixing an eager import before raising a limit.
Never update all limits just to make a failed run green.

## Browser coverage

The production suite builds into a temporary directory and runs under a path prefix. It checks CSS
support in Chromium, lazy loading, every available theme, iframe theme propagation, runtime tokens,
and 48 layout/theme/corner/new-tab placement combinations. It also checks keyboard focus, address
emphasis, new-tab hover, menus, disabled feedback, viewport placement, all internal pages,
onboarding, split panes, Find outlines, bookmarks-bar surfaces, resize gutters, normal-motion
transitions, and OS/application reduced motion.

New-tab visibility includes actual paint checks: a stable button screenshot must change when only
its SVG is hidden. A negative fixture covers the SVG with an opaque layer while leaving the button
clickable, proving the check catches the previous stacking regression. These small differential
screenshots do not need OS-specific golden images.

Source scans and isolated HMR copies exclude nested Git checkouts and dependency directories,
keeping vendored sources outside frontend styling policy. HMR checks copy the source to a temporary
project with a separate cache. They edit the copy, verify shell/dialog/panel/tab identity, shared
token propagation, and iframe CSS updates, then remove the copy. They never modify working-tree
styles or a running development server. Update timings are diagnostic only; there is no
machine-speed assertion.

UI matrix actions run sequentially because they change one live browser's preferences. The
test-directory lint override permits those dependent awaits. Independent file reads are batched.
This is a Chromium suite; it does not claim Firefox/WebKit coverage or exact full-page pixel
equality for animated images.
