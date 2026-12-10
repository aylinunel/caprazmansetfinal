# Literature

`references.bib` holds the works the analysis pipeline, the BiasGuard cards and the Turkish dataset design rely on: 89 entries, updated 2026-12-10.
It starts from the 45-entry literature review of the same day and keeps all of it, with corrections.
It adds the persuasion-technique taxonomy and its datasets, framing theory, and the statistics the pipeline computes.
`tests_repo/test_literature.py` checks the file on every test run.

Every entry carries three extra fields. BibTeX ignores them, so the file still works in any reference manager.

| Field | Meaning |
|---|---|
| `keywords` | the pipeline stage(s) the work supports (below) and a theme |
| `usedby` | the cards, repo files or design documents that rely on it |
| `verified` | how the record was checked on 2026-12-10: `doi`, `arxiv` or `title` (matched in OpenAlex or arXiv), or `unchecked` with a note saying why |

## Stages

| Tag | Stage | Main works |
|---|---|---|
| `stage-A-slant` | where each outlet stands | Gentzkow & Shapiro 2010; Baly et al. 2018; Ozbagriacik & Dubossarsky 2026; Mantel 1967 |
| `stage-B-events` | events and blind spots | İşeri et al. 2019; Panayırcı et al. 2016; Binici et al. 2025 |
| `stage-C-wording` | loaded language and labels | SemEval-2023 Task 3; PTC (Da San Martino et al. 2019); Spinde et al. 2021; Hamborg et al. 2019 |
| `stage-D-framing` | how outlets frame the same event | Entman 1993; Iyengar 1991; Semetko & Valkenburg 2000; Media Frames Corpus; Akyürek et al. 2020 |
| `stage-E-topic-tone` | topic and tone | TTC-3600; Mutlu & Özgür 2022; Zümberoğlu et al. 2025 |
| `stage-F-statistics` | the tests behind every number on the site | Benjamini & Hochberg; Wilson; Spearman; Phipson & Smyth; Mantel-Haenszel; Cohen; Hanley & McNeil |
| `stage-G-robustness` | transfer, shortcuts, robustness | Field et al. 2018; Ozturk et al. 2024; SAFARI; MBIB |
| `stage-H-dataset` | the Turkish dataset | the SemEval/CheckThat! series, JRC guidelines, Stefanovitch & Piskorski 2023, INCEpTION, BABE |

Themes: `persuasion-taxonomy`, `framing-theory`, `tr-media-context` (the Turkish media system), `llm-review` (AI annotation).

## The persuasion taxonomy the dataset is built on

The Turkish dataset annotates in the **SemEval-2023 Task 3 taxonomy**: 6 coarse categories and 23 fine techniques, following the JRC annotation guidelines.
It adds project-only labels where SemEval has none.
The bib keeps the full lineage, so each label can be traced to where it was defined:

1. Da San Martino et al. 2019: the Propaganda Techniques Corpus, 18 techniques at span level.
2. SemEval-2020 Task 11: 14 techniques, span identification.
3. SemEval-2021 Task 6: 22 techniques, text and images.
4. SemEval-2023 Task 3, with the ACL 2023 dataset paper and the JRC guidelines: genre, 14 policy frames, 23 techniques, 9 languages.
5. Stefanovitch & Piskorski 2023: the agreement measure for that campaign.
6. CheckThat! 2024 Task 3, SemEval-2024 Task 4 and SemEval-2025 Task 10: the same taxonomy in later languages, plus entity framing.

None of these covers Turkish, so the Turkish dataset is the first one for this taxonomy.
SemEval subtask 2's frames come from the Media Frames Corpus (Card et al. 2015), which is why that corpus sits in both the framing and dataset stages.

## Which sources ground each card

| Card | Status | Sources (bib keys) |
|---|---|---|
| episodic-framing | live | iyengar-1991-responsible |
| thematic-framing | candidate | iyengar-1991-responsible |
| emphasis-framing | candidate | entman-1993-framing, scheufele-1999-framing-effects, devreese-2005-typology, card-2015-mfc, liu-2019-headline-frames, akyurek-2020-multilingual-framing, piskorski-2023-semeval-task3 |
| consequence-framing | candidate | semetko-2000-framing-european, devreese-2005-typology |
| responsibility-framing | candidate | semetko-2000-framing-european, iyengar-1991-responsible, shanahan-2018-npf, piskorski-2025-semeval-task10, hamborg-2023-pfa, binici-2025-earthquake-framing, panayirci-2016-corruption-framing |
| metaphorical-framing | candidate | gamson-1989-nuclear |
| loaded-language | candidate | piskorski-2023-semeval-task3 (Loaded Language), dasanmartino-2019-ptc, rashkin-2017-truth-shades, spinde-2021-bias-words |
| labeling | candidate | piskorski-2023-semeval-task3 (Name Calling-Labeling), dasanmartino-2019-ptc, hamborg-2019-wcl50 |
| word-choice | candidate | hamborg-2019-wcl50, hamborg-2020-wcl-srw, spinde-2021-babe, spinde-2021-bias-words |
| causal-overclaim | candidate | piskorski-2023-semeval-task3 (Causal Oversimplification) |
| spin | candidate | piskorski-2023-semeval-task3 (Exaggeration-Minimisation, partial match) |
| selective-statistics | candidate | gigerenzer-2007-health-statistics (primary), moynihan-2000-medications-news (supporting); context: sacco-2000-crime-statistics, best-2012-damned-lies, kouts-klemm-2026-data-literacy. **Partial match** (see below). |

### How the selective-statistics anchor was chosen (2026-12-10)

No media-bias or persuasion taxonomy defines the card's technique. Neither SemEval-2023, Spinde et al. 2023 nor Menzner & Leidner 2026 has a statistics type; Menzner & Leidner mention "statistics that do not add up" only as a clue for omission.
The search therefore moved to research on numbers in the news. In OpenAlex, eight candidates were graded.
A council of three stances, all from one model, then weighed them. Its confidence was 0.7.

- **Gigerenzer et al. 2007** is the primary anchor. It shows that nontransparent number formats change what a figure means: relative risk without the absolute base, and survival rates instead of mortality. Such framing may be unintentional or deliberate, and journalists are among those who misread it. The card's narrow-denominator definition is one case of this, so the match is partial.
- **Moynihan et al. 2000** shows the pattern is a property of news text: 83% of the US stories that quantified a drug's benefit gave the relative figure only.
- Both were checked against their abstracts (PubMed 26161749 and 10833211). The publishers blocked the full texts, so a domain reviewer should confirm the fit before the card goes live.

`KNOWN_GAPS` in the test is now empty. Any new card without a source fails the test.

## What changed from the 2026-12-10 review

The `unresolved-*` keys were replaced with their real citations:

| Old key | New key |
|---|---|
| unresolved-2019-ijoc-gulf | furman-2019-gulf-crisis |
| unresolved-2019-ijoc-sphere | iseri-2019-sphere-consensus |
| unresolved-2023-covid-framing | benmoussa-2023-covid-turkey |
| unresolved-2016-corruption-framing | panayirci-2016-corruption-framing |
| unresolved-2020-capture-strategies | coskun-2020-capture-strategies |
| unresolved-2024-safari-crosslingual | azizov-2024-safari |
| unresolved-2022-mukayese | safaya-2022-mukayese |
| unresolved-2024-satire-tr | ozturk-2024-satire-tr |
| unresolved-2024-llnewsbias | llnewsbias-2024 |
| unresolved-2024-xmp | lin-2024-xmp |
| unresolved-2026-bias-elements | menzner-2026-bias-elements |
| unresolved-2023-survey-cross | vallejo-2023-connecting-dots |
| unresolved-2025-bias-detector | ghosh-2025-bias-detector |
| unresolved-nd-trt-fake | kulaksiz-2025-trt-fake |
| unresolved-nd-clickbait-tr | genc-nd-clickbait-tr |
| yanatma-nd-state-ads | yanatma-2021-state-ads (the peer-reviewed IJPP version) |
| kilin-2015-ttc3600 | kilinc-2015-ttc3600 |
| hamborg-2022-pfa | hamborg-2023-pfa |

Other corrections:
- **Authors:** Akser & Baybars Hawks (was "Baybars"); Kılınç (was "Kılın").
- **Titles:** the COVID, survey, LLNewsBias and xMP titles were wrong or missing.
- **Venue and DOIs:**
  - the journal for Spinde 2021 (Information Processing & Management);
  - DOIs added for BABE, the Hamborg review, NewsWCL50, the SRW paper, the Ozbagriacik paper and TTC-3600;
  - Baly 2018 entry type fixed.

The review's claim about the COVID paper (elite polarisation vs. consensus) could not be confirmed; read the paper before citing it for that point.

## Still unchecked

These entries have no bibliographic index record and keep `verified = {unchecked}`:
- the JRC guidelines (full author list);
- Conover 1999 and Krippendorff 2018 (editions not indexed);
- the Genç clickbait thesis;
- the grey-literature monitors: MOM, BİA, MPM, RSF, IPI, DNR and the Reuters special report.

Two entries have surnames only: the Gulf crisis and Sphere of consensus papers (IJoC, no DOI).
LLNewsBias has no author list in its DOI record.
Fill these in from the PDFs before any of them is cited in print.
