## ADDED Requirements

### Requirement: Start with recent months where that is safe
When the first page is home, or an event whose headlines all fall in the last 30 days, the page SHALL start with
`core` and the months that cover the last 30 days only.

#### Scenario: Home page on a fresh visit
- **WHEN** a reader opens `#/`
- **THEN** only `core` and the recent months' `a-`, `u-` and `l-` packs are fetched
- **AND** the page shows the same text as with every month loaded

#### Scenario: Old event opened directly
- **WHEN** a reader opens an event from an older month
- **THEN** every month loads before the page renders

### Requirement: Other pages get every month
A page that is not on the recent-only list SHALL be shown with every month loaded.

#### Scenario: Leaving home
- **WHEN** a reader on a recent-only home page opens Kurumlar
- **THEN** the page reloads with every month and shows season-wide numbers

### Requirement: Season-wide numbers do not depend on loaded months
Every number shown as covering the whole season SHALL be the same whether recent months or every month is loaded.

#### Scenario: Outlet counts
- **WHEN** a page shows an outlet's headline count with only recent months loaded
- **THEN** the count comes from `core` and equals the count with every month loaded
