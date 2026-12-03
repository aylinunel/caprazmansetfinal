## ADDED Requirements

### Requirement: Start with the newest month
The page SHALL start with `core` and the newest month's article pack only.

#### Scenario: Home page on a fresh visit
- **WHEN** a reader opens `#/`
- **THEN** only `core` and `a-<newest month>` are fetched before the page renders
- **AND** no `u-` or `l-` pack for an older month is fetched

### Requirement: Season-wide numbers do not depend on loaded months
Every number shown as covering the whole season SHALL be the same whether one month or every month is loaded.

#### Scenario: Outlet counts before older months load
- **WHEN** the home page shows an outlet's headline count with only the newest month loaded
- **THEN** the count equals the count shown after every month is loaded

### Requirement: Pages that need every month wait for them
A page that reads the whole headline list SHALL load every month before it renders, and SHALL show that it is
loading.

#### Scenario: Search
- **WHEN** a reader opens search with only the newest month loaded
- **THEN** a "Önceki aylar yükleniyor" line shows, every month loads, and the results match a full load

#### Scenario: Old event
- **WHEN** a reader opens an event from an older month
- **THEN** that event's months load and its headlines all show

### Requirement: A failed month can be retried
A month whose pack fails to load SHALL be fetched again the next time a page asks for it.

#### Scenario: Network drop
- **WHEN** an older month's pack fails and the reader opens the page again
- **THEN** the month is fetched again
