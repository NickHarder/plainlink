"""The review dashboard: one page built from the bundle, where the owner judges each item.

    scripts/okf_bundle.py dashboard docs --out <file> --owner <id> [--commit <sha>] [--evals evals]

The page is a view (`make review`). It is built from the concepts and thrown away, and it reads
nothing but what was embedded in it when it was built: no key, no address, no file. What it writes
is a review (see `okf.review`), the owner's verdicts, which the `apply-review` skill carries into
the documents. With the eval suite's directory, each case is on the page as one item, its YAML as
written, and the trace (`make trace`) is on it line by line, each line with the id it names.

An item is what the owner judges, and a concept's items are found from its headings. A heading
that defines an id (`### P-01: …`, `### [SEC-01] …`) is an item through the next heading at its
level or above, or the next id. A heading without an id owns the lines before its first child
heading: each table row there is an item, each decision block (`**Claim:**` through `**How to
reverse:**`) is one, and the prose that is left, with the heading, is the section's own item. Those
items are named under the headings above them, `phases/phase-1`, `deviation-register/DV-01`;
the first heading of a document names nothing but its own lines. A metric's card and a decision's
record are judged whole. Each item carries a hash of its text, so that the next page can say what
changed since the owner last looked, and each concept carries the hash an approval records, so that
an approve verdict holds to the text the owner saw. For the context panel beside an item, each
document carries where it stands, with the bundle check's drift notes on it, and each case its last
run and its recording. The page's own text, its style and its script
are in `dashboard.html` beside this module, with the data in a JSON block; `render.py` says how an
item's Markdown is rendered into it.

A Mermaid block in an item is drawn on the page by the Mermaid library, which `vendor/` holds at
the version and hash `vendor/mermaid.json` records. The library is embedded only in a page that
has such a block, so a page without a diagram stays small, and the page's own policy forbids every
request, so a library inside it reaches nothing either.
"""

import datetime
import hashlib
import html
import itertools
import json
import re
from dataclasses import asdict, dataclass, replace
from pathlib import Path
from typing import Final

from markdown_it import MarkdownIt

from okf.approval import approval_summary, approved_sha256
from okf.changes import text_at_commit, word_changes
from okf.conformance import TYPE_KEY
from okf.documents import Bundle, Document, document_from_text, yaml_mapping
from okf.drift import drift_notes, forget_commits
from okf.index import title_of
from okf.markdown import PROSE, MarkdownLine, heading_of, markdown_lines
from okf.render import markdown_renderer
from okf.review import (
    ANSWER_KEY,
    ANSWERS_KEY,
    CONCEPT_KEY,
    ITEM_KEY,
    REVIEWED_COMMIT_KEY,
    Verdict,
    case_named,
    case_path_text,
    concept_named,
    is_review,
    last_review_at,
    verdict_mappings,
    verdicts_of,
    written_at,
)
from okf.trace import (
    DRIVER,
    GUARDRAIL,
    HEADING_DEFINITION_PATTERN,
    ID_PATTERN,
    NORTH_STAR,
    PROVES_KEY,
    RESULTS_FILE,
    ROLE_KEY,
    SUPPORTS_KEY,
    TABLE_ROW_DEFINITION_PATTERN,
    WHOLE_ID_PATTERN,
    EvalCase,
    Trace,
    prefix_of,
    read_trace,
    text_items,
    trace_report,
)
from okf.trust import AT_KEY, BY_KEY, GENERATED_KEY, STATUS_KEY, stale_since, trust_tier

PAGE_FILE: Final = Path(__file__).with_name("dashboard.html")
DATA_PLACEHOLDER: Final = "__REVIEW_DATA__"
# The page's policy as a file: no request of any kind. Served from the project (`okf.serve`), the
# page may post to its own address and to nothing else: the one exception, so the review lands
# in the bundle by itself.
FILE_POLICY: Final = "default-src 'none'; script-src 'unsafe-inline';"
SERVED_POLICY: Final = "default-src 'none'; connect-src 'self'; script-src 'unsafe-inline';"
SERVE_KEY: Final = "serve"
TOKEN_KEY: Final = "token"  # noqa: S105  the key's name in the page's data, not a secret
REVIEWS_PATH_KEY: Final = "reviews_path"
REVIEWS_PATH: Final = "/reviews"
MERMAID_LIBRARY_FILE: Final = Path(__file__).with_name("vendor") / "mermaid.min.js"
LIBRARY_PLACEHOLDER: Final = "<!-- __MERMAID_LIBRARY__ -->"
# How markdown-it renders a fence that says `mermaid`: the mark a page with a diagram carries.
MERMAID_BLOCK_MARK: Final = 'class="language-mermaid"'
# A script element ends at the first `</script` in it, in any case; inside the library's text that
# would end it early, so it is written `<\/script`, which JavaScript reads the same.
SCRIPT_END_PATTERN: Final = re.compile(r"</(script)", re.IGNORECASE)
# The types of concept the page shows, in the order the method's ladder produces them.
REVIEWED_TYPES: Final = (
    "Plan",
    "Deliverables",
    "Audit",
    "Audit Area",
    "Users",
    "Architecture",
    "Key Metrics",
    "Metric",
    "Decision",
)
# A concept of these types is judged whole: a metric's card, a decision's record.
WHOLE_CONCEPT_KINDS: Final = {"Metric": "metric", "Decision": "decision"}
# What an id is, from its capitals.
KINDS_BY_PREFIX: Final = {
    "P": "persona",
    "AP": "anti-persona",
    "UC": "use case",
    "DV": "deviation",
    "NS": "metric",
    "DR": "metric",
    "GR": "metric",
}
# What an id is in a document of this type, when its capitals say nothing: an audit's areas name
# their own.
KINDS_BY_TYPE: Final = {"Audit": "finding", "Audit Area": "finding"}
SECTION_KIND: Final = "section"
ROW_KIND: Final = "row"
DECISION_KIND: Final = "decision"
ITEM_KIND: Final = "item"
# A heading at this level or deeper names the items under it; the first heading of a document, at
# level one, names nothing but its own lines.
NAMESPACE_LEVEL: Final = 2
FRAGMENT_SEPARATOR: Final = "/"
DECISION_FRAGMENT: Final = "decision"
ROW_FRAGMENT: Final = "row"
BUNDLE_ROOT: Final = "/"
NOT_A_SLUG_CHARACTER: Final = re.compile(r"[^a-z0-9]+")
TABLE_LINE_PATTERN: Final = re.compile(r"\s{0,3}\|")
TABLE_SEPARATOR_PATTERN: Final = re.compile(r"\s{0,3}\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*")
CELL_SEPARATOR: Final = "|"
# The marks around a cell's text that are not the text: a code span, a bracket, bold.
CELL_MARKS: Final = "`[]* "
CLAIM_LABEL: Final = "**Claim:**"
REVERSE_LABEL: Final = "**How to reverse:**"
BOLD_MARKS: Final = "**"
BLANK_RUN_PATTERN: Final = re.compile(r"\n{3,}")
# `</` would end the page's data block early; JSON reads the escaped form as the same text.
DATA_BLOCK_END_PATTERN: Final = re.compile(r"</")
WRITTEN_TIME_FORMAT: Final = "%Y-%m-%dT%H:%M:%SZ"
DONE_KEY: Final = "done"
COMMIT_KEY: Final = "commit"
ANSWER_HTML_KEY: Final = "html"
# An eval case on the page: a file of the suite, judged whole, with no approval of its own.
CASE_TYPE: Final = "Eval case"
CASE_KIND: Final = "case"
CASE_STATEMENT_KEY: Final = "statement"
CASE_APPROVAL: Final = "held by the gate, not approved"
YAML_FENCE_OPENING: Final = "```yaml"
FENCE_CLOSING: Final = "```"
AS_WRITTEN_OPENING: Final = '<details class="as-written"><summary>As written</summary>\n'
AS_WRITTEN_CLOSING: Final = "</details>\n"
# What an item shows before its text: a metric's role and place in the trace, a case's fields.
ROLE_WORDS: Final = {NORTH_STAR: "north star", DRIVER: "driver", GUARDRAIL: "guardrail"}
ROLE_LABEL: Final = "Role"
SUPPORTS_LABEL: Final = "Supports"
PROVES_LABEL: Final = "Proves"
CASE_FACT_LABELS: Final = ("Id", "Tier", "Type", "Statement", "Guards", "Metrics")
# Where a document stands, as the context panel beside an item says it.
STATUS_LABEL: Final = "Status"
TRUST_LABEL: Final = "Trust"
APPROVAL_LABEL: Final = "Approval"
STALE_LABEL: Final = "Stale since"
WRITTEN_LABEL: Final = "Last written"
JUDGED_LABEL: Final = "Last judged here"
WRITTEN_BY_SEPARATOR: Final = " by "
# What the eval suite holds on a case beyond its YAML: the last run's report and the recording.
CASSETTES_DIRECTORY_NAME: Final = "cassettes"
CASSETTE_SUFFIX: Final = ".json"
VERDICT_LABEL: Final = "Verdict"
MODE_LABEL: Final = "Mode"
MODEL_LABEL: Final = "Model"
COMMIT_LABEL: Final = "Commit"
LIST_SEPARATOR: Final = ", "
# A decision's labelled paragraphs read as one definition list, the labels the terms.
LABEL_PARAGRAPH_PATTERN: Final = re.compile(r"\*\*([^*\n]+?):\*\*[ \t]*(.*)", re.DOTALL)
PARAGRAPH_BREAK_PATTERN: Final = re.compile(r"\n[ \t]*\n")
PARAGRAPH_BREAK: Final = "\n\n"
DECISION_LIST_OPENING: Final = '<dl class="decision">\n'
DECISION_LIST_CLOSING: Final = "</dl>\n"
# The trace's report indents each level by this much.
TRACE_INDENT: Final = "  "


@dataclass(frozen=True)
class Item:
    """One thing the owner judges: where it is, what it is, and its text."""

    fragment: str
    kind: str
    identifier: str
    heading: str
    markdown: str
    line_number: int
    item_hash: str


@dataclass(frozen=True)
class HeadingLine:
    """A heading of a concept's body: where it is among the lines, and what it is."""

    line_index: int
    level: int
    text: str
    identifier: str


@dataclass(frozen=True)
class Region:
    """The lines a heading without an id owns, before its first child heading.

    `start_index` is the heading's line, or the first line of the body for the lines before any
    heading; `heading_text` is what the region is called; `fragment` names its items; `is_leaf` says
    that no heading is under it.
    """

    fragment: str
    heading_text: str
    start_index: int
    end_index: int
    is_leaf: bool


@dataclass(frozen=True)
class Table:
    """A table among a region's lines: its header, its separator and its rows, as line indexes."""

    header_index: int
    separator_index: int
    row_indexes: tuple[int, ...]


def slug_of(text: str) -> str:
    """Return a heading's text as a fragment: lowercase words joined by hyphens."""
    return NOT_A_SLUG_CHARACTER.sub("-", text.lower()).strip("-")


def kind_of_id(identifier: str, type_name: str, otherwise: str) -> str:
    """Return what an id's item is: from the id's capitals, else from the document's type."""
    return KINDS_BY_PREFIX.get(prefix_of(identifier), KINDS_BY_TYPE.get(type_name, otherwise))


def heading_lines_of(lines: list[MarkdownLine]) -> list[HeadingLine]:
    """Return every heading among a body's lines, with the id it defines when it defines one."""
    found: list[HeadingLine] = []
    for line_index, line in enumerate(lines):
        if line.kind != PROSE:
            continue
        heading = heading_of(line.text)
        if heading is None:
            continue
        defined = HEADING_DEFINITION_PATTERN.match(heading.text)
        identifier = defined.group("identifier") if defined is not None else ""
        found.append(HeadingLine(line_index, heading.level, heading.text, identifier))
    return found


def text_hash(text: str) -> str:
    """Return the hash of an item's text, so that a change to it shows on the next page."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def markdown_of(lines: list[MarkdownLine], start_index: int, end_index: int) -> str:
    """Return the lines between two indexes as the text an item shows, blank runs collapsed."""
    joined = "\n".join(line.written for line in lines[start_index:end_index])
    return BLANK_RUN_PATTERN.sub("\n\n", joined).strip()


def item_from(
    *, fragment: str, kind: str, identifier: str, heading: str, markdown: str, line_number: int
) -> Item:
    """Return an item with the hash of its text; each part is named, so that none is swapped."""
    return Item(fragment, kind, identifier, heading, markdown, line_number, text_hash(markdown))


def whole_concept_item(concept: Document, kind: str) -> Item:
    """Return a concept judged whole, named by its file: a metric's card, a decision's record."""
    stem = concept.relative_path.stem
    identifier = stem if WHOLE_ID_PATTERN.fullmatch(stem) else ""
    body_text = BLANK_RUN_PATTERN.sub("\n\n", concept.body).strip()
    return item_from(
        fragment=stem,
        kind=kind,
        identifier=identifier,
        heading=title_of(concept),
        markdown=body_text,
        line_number=concept.body_line_number,
    )


def id_extent_end(headings: list[HeadingLine], position: int, line_count: int) -> int:
    """Return where an id heading's item ends: the next heading at its level or above, or id."""
    heading = headings[position]
    ends = [
        other.line_index
        for other in headings[position + 1 :]
        if other.level <= heading.level or other.identifier
    ]
    return ends[0] if ends else line_count


def id_items(type_name: str, lines: list[MarkdownLine], headings: list[HeadingLine]) -> list[Item]:
    """Return the items the id headings define, each through the end of its text."""
    found: list[Item] = []
    for position, heading in enumerate(headings):
        if not heading.identifier:
            continue
        end_index = id_extent_end(headings, position, len(lines))
        found.append(
            item_from(
                fragment=heading.identifier,
                kind=kind_of_id(heading.identifier, type_name, ITEM_KIND),
                identifier=heading.identifier,
                heading=heading.text,
                markdown=markdown_of(lines, heading.line_index, end_index),
                line_number=lines[heading.line_index].line_number,
            )
        )
    return found


def swallowed_line_indexes(headings: list[HeadingLine], line_count: int) -> frozenset[int]:
    """Return the lines inside an id heading's item: a heading there is part of the item."""
    swallowed: set[int] = set()
    for position, heading in enumerate(headings):
        if heading.identifier:
            end_index = id_extent_end(headings, position, line_count)
            swallowed.update(range(heading.line_index + 1, end_index))
    return frozenset(swallowed)


def regions_of(
    concept: Document, lines: list[MarkdownLine], headings: list[HeadingLine]
) -> list[Region]:
    """Return the regions of a body: the lines before its first heading, then each heading's own.

    A heading without an id owns the lines up to its first child heading, and is named under the
    headings above it from level two down; the lines before any heading are named by the file.
    """
    swallowed = swallowed_line_indexes(headings, len(lines))
    first_heading_index = headings[0].line_index if headings else len(lines)
    regions = [
        Region(
            fragment=concept.relative_path.stem,
            heading_text=title_of(concept),
            start_index=0,
            end_index=first_heading_index,
            is_leaf=not headings,
        )
    ]
    open_headings: list[HeadingLine] = []
    for position, heading in enumerate(headings):
        if heading.line_index in swallowed:
            continue
        while open_headings and open_headings[-1].level >= heading.level:
            open_headings.pop()
        if heading.identifier:
            continue
        later = headings[position + 1 :]
        same_or_above = [other.line_index for other in later if other.level <= heading.level]
        extent_end = same_or_above[0] if same_or_above else len(lines)
        children = [other.line_index for other in later if other.line_index < extent_end]
        names = [slug_of(above.text) for above in open_headings if above.level >= NAMESPACE_LEVEL]
        regions.append(
            Region(
                fragment=FRAGMENT_SEPARATOR.join([*names, slug_of(heading.text)]),
                heading_text=heading.text,
                start_index=heading.line_index,
                end_index=children[0] if children else extent_end,
                is_leaf=not children,
            )
        )
        open_headings.append(heading)
    return regions


def is_table_line(line: MarkdownLine) -> bool:
    """Return whether a line is a row of a table, as written."""
    return line.kind == PROSE and TABLE_LINE_PATTERN.match(line.written) is not None


def tables_in(lines: list[MarkdownLine], start_index: int, end_index: int) -> list[Table]:
    """Return the tables among a region's lines: a header, a separator, then the rows."""
    tables: list[Table] = []
    line_index = start_index
    while line_index < end_index - 1:
        header = lines[line_index]
        separator = lines[line_index + 1]
        is_a_table = (
            is_table_line(header)
            and separator.kind == PROSE
            and TABLE_SEPARATOR_PATTERN.fullmatch(separator.written) is not None
        )
        if not is_a_table:
            line_index += 1
            continue
        row_indexes: list[int] = []
        row_index = line_index + 2
        while row_index < end_index and is_table_line(lines[row_index]):
            row_indexes.append(row_index)
            row_index += 1
        tables.append(Table(line_index, line_index + 1, tuple(row_indexes)))
        line_index = row_index
    return tables


def first_cell_of(row_line: str) -> str:
    """Return a row's first cell without the marks around it: `SEC-01`, [DV-01], **bold**."""
    cells = row_line.strip().strip(CELL_SEPARATOR).split(CELL_SEPARATOR)
    return cells[0].strip().strip(CELL_MARKS)


def row_items(
    region: Region, type_name: str, lines: list[MarkdownLine], table: Table
) -> list[Item]:
    """Return a table's rows as items, each shown under the table's own header."""
    found: list[Item] = []
    for ordinal, row_index in enumerate(table.row_indexes, start=1):
        row_line = lines[row_index].written
        cell_text = first_cell_of(row_line)
        defined = TABLE_ROW_DEFINITION_PATTERN.match(row_line)
        identifier = defined.group("identifier") if defined is not None else ""
        is_an_id = WHOLE_ID_PATTERN.fullmatch(cell_text) is not None
        name = cell_text if is_an_id else slug_of(cell_text) or f"{ROW_FRAGMENT}-{ordinal}"
        found.append(
            item_from(
                fragment=f"{region.fragment}{FRAGMENT_SEPARATOR}{name}",
                kind=kind_of_id(identifier, type_name, ROW_KIND) if identifier else ROW_KIND,
                identifier=identifier,
                heading=cell_text,
                markdown=markdown_of(lines, table.header_index, table.separator_index + 1)
                + "\n"
                + row_line.strip(),
                line_number=lines[row_index].line_number,
            )
        )
    return found


def starts_with_label(line: MarkdownLine, label: str) -> bool:
    """Return whether a line of prose opens a labelled paragraph of a decision block."""
    return line.kind == PROSE and line.written.lstrip().startswith(label)


def decision_block_end(lines: list[MarkdownLine], start_index: int, end_index: int) -> int:
    """Return where a decision block ends: after its last paragraph, or at the next claim."""
    for line_index in range(start_index + 1, end_index):
        if starts_with_label(lines[line_index], CLAIM_LABEL):
            return line_index
        if starts_with_label(lines[line_index], REVERSE_LABEL):
            paragraph_ends = [
                after
                for after in range(line_index + 1, end_index)
                if not lines[after].written.strip()
            ]
            return paragraph_ends[0] if paragraph_ends else end_index
    return end_index


def decision_blocks_in(
    lines: list[MarkdownLine], start_index: int, end_index: int
) -> list[tuple[int, int]]:
    """Return each decision block among a region's lines, as the indexes it spans."""
    blocks: list[tuple[int, int]] = []
    line_index = start_index
    while line_index < end_index:
        if not starts_with_label(lines[line_index], CLAIM_LABEL):
            line_index += 1
            continue
        block_end = decision_block_end(lines, line_index, end_index)
        blocks.append((line_index, block_end))
        line_index = block_end
    return blocks


def claim_text_of(claim_line: str) -> str:
    """Return a decision block's name: its claim without the label, which the address line shows."""
    labelled = labelled_paragraph(claim_line)
    return labelled[1] if labelled is not None else claim_line.strip().replace(BOLD_MARKS, "")


def decision_items(
    region: Region, lines: list[MarkdownLine], blocks: list[tuple[int, int]]
) -> list[Item]:
    """Return a region's decision blocks as items, counted within the region."""
    return [
        item_from(
            fragment=f"{region.fragment}{FRAGMENT_SEPARATOR}{DECISION_FRAGMENT}-{ordinal}",
            kind=DECISION_KIND,
            identifier="",
            heading=claim_text_of(lines[start_index].written),
            markdown=markdown_of(lines, start_index, end_index),
            line_number=lines[start_index].line_number,
        )
        for ordinal, (start_index, end_index) in enumerate(blocks, start=1)
    ]


def region_items(region: Region, type_name: str, lines: list[MarkdownLine]) -> list[Item]:
    """Return a region's items: its rows, its decision blocks, and its own prose with its heading.

    The section's own item exists when prose is left once the rows and the blocks are taken out,
    or when the region is a leaf with nothing else in it.
    """
    tables = tables_in(lines, region.start_index, region.end_index)
    blocks = decision_blocks_in(lines, region.start_index, region.end_index)
    taken = {
        line_index
        for table in tables
        for line_index in (table.header_index, table.separator_index, *table.row_indexes)
    } | {
        line_index
        for start_index, end_index in blocks
        for line_index in range(start_index, end_index)
    }
    remaining = [
        line
        for line_index, line in enumerate(lines[: region.end_index])
        if line_index >= region.start_index and line_index not in taken
    ]
    has_a_heading = (
        bool(lines)
        and region.start_index < len(lines)
        and heading_of(lines[region.start_index].text) is not None
    )
    prose = [
        line
        for position, line in enumerate(remaining)
        if line.written.strip() and not (position == 0 and has_a_heading)
    ]
    found: list[Item] = []
    if prose or (region.is_leaf and not tables and not blocks and remaining):
        joined = "\n".join(line.written for line in remaining)
        found.append(
            item_from(
                fragment=region.fragment,
                kind=SECTION_KIND,
                identifier="",
                heading=region.heading_text,
                markdown=BLANK_RUN_PATTERN.sub("\n\n", joined).strip(),
                line_number=remaining[0].line_number,
            )
        )
    for table in tables:
        found.extend(row_items(region, type_name, lines, table))
    found.extend(decision_items(region, lines, blocks))
    return found


def with_distinct_fragments(items: list[Item]) -> list[Item]:
    """Return the items with a second item of a name counted: `rows/none-yet`, `rows/none-yet-2`."""
    seen: dict[str, int] = {}
    distinct: list[Item] = []
    for item in items:
        count = seen.get(item.fragment, 0) + 1
        seen[item.fragment] = count
        distinct.append(item if count == 1 else replace(item, fragment=f"{item.fragment}-{count}"))
    return distinct


def items_of(concept: Document) -> list[Item]:
    """Return the items of a concept, in the order of their lines."""
    type_name = concept.text_field(TYPE_KEY)
    whole_kind = WHOLE_CONCEPT_KINDS.get(type_name)
    if whole_kind is not None:
        return [whole_concept_item(concept, whole_kind)]
    lines = markdown_lines(concept.body, concept.body_line_number)
    headings = heading_lines_of(lines)
    found = id_items(type_name, lines, headings)
    for region in regions_of(concept, lines, headings):
        found.extend(region_items(region, type_name, lines))
    return with_distinct_fragments(sorted(found, key=lambda item: item.line_number))


def labelled_paragraph(paragraph: str) -> tuple[str, str] | None:
    """Return a paragraph that opens with a bold label as the label and its text, else None."""
    matched = LABEL_PARAGRAPH_PATTERN.fullmatch(paragraph.strip())
    return (matched.group(1).strip(), matched.group(2).strip()) if matched is not None else None


def definition_list_of(paragraphs: list[str], renderer: MarkdownIt) -> str:
    """Return labelled paragraphs as one definition list: each label a term, its text the detail."""
    labelled = [pair for pair in map(labelled_paragraph, paragraphs) if pair is not None]
    terms = [
        f"<dt>{html.escape(label)}</dt>\n<dd>{renderer.renderInline(text)}</dd>\n"
        for label, text in labelled
    ]
    return f"{DECISION_LIST_OPENING}{''.join(terms)}{DECISION_LIST_CLOSING}"


def decision_html(markdown: str, renderer: MarkdownIt) -> str:
    """Return a decision's text with each run of labelled paragraphs as a definition list.

    The claim, the evidence, the alternative, why it was rejected and how to reverse it align as
    terms; the prose around them, a record's opening or its context, renders as written.
    """
    paragraphs = PARAGRAPH_BREAK_PATTERN.split(markdown.strip())
    runs = itertools.groupby(
        paragraphs, key=lambda paragraph: labelled_paragraph(paragraph) is None
    )
    parts = [
        renderer.render(PARAGRAPH_BREAK.join(run))
        if is_prose
        else definition_list_of(list(run), renderer)
        for is_prose, run in runs
    ]
    return "".join(parts)


def item_html(item: Item, renderer: MarkdownIt) -> str:
    """Return an item's text as the page shows it: a decision as a definition list, else as is."""
    if item.kind == DECISION_KIND:
        return decision_html(item.markdown, renderer)
    rendered: str = renderer.render(item.markdown)
    return rendered


def facts(pairs: list[tuple[str, str]]) -> list[dict[str, str]]:
    """Return the label and value pairs an item opens with, leaving out those with no value."""
    return [{"label": label, "value": value} for label, value in pairs if value]


def metric_facts(concept: Document) -> list[dict[str, str]]:
    """Return what a metric's card opens with: its role, what it supports and what it proves."""
    role = concept.text_field(ROLE_KEY)
    return facts(
        [
            (ROLE_LABEL, ROLE_WORDS.get(role, role)),
            (SUPPORTS_LABEL, concept.text_field(SUPPORTS_KEY)),
            (PROVES_LABEL, LIST_SEPARATOR.join(text_items(concept.fields.get(PROVES_KEY)))),
        ]
    )


def facts_of(concept: Document, item: Item) -> list[dict[str, str]]:
    """Return what an item opens with: a metric's card has its frontmatter, the rest nothing."""
    if item.kind == WHOLE_CONCEPT_KINDS["Metric"] and item.fragment == concept.relative_path.stem:
        return metric_facts(concept)
    return []


def case_facts(case: EvalCase, statement: str) -> list[dict[str, str]]:
    """Return the small table a case opens with: id, tier, type, statement, guards, metrics."""
    values = (
        case.case_id,
        case.tier,
        case.case_type,
        statement,
        LIST_SEPARATOR.join(case.guards),
        LIST_SEPARATOR.join(case.metrics),
    )
    return facts(list(zip(CASE_FACT_LABELS, values, strict=True)))


def written_text(concept: Document) -> str:
    """Return when a concept says it was last written, and by whom, as `generated` gives them."""
    generated = concept.fields.get(GENERATED_KEY)
    if not isinstance(generated, dict):
        return ""
    written_at_text = str(generated.get(AT_KEY) or "")
    written_by_text = str(generated.get(BY_KEY) or "")
    return WRITTEN_BY_SEPARATOR.join(part for part in (written_at_text, written_by_text) if part)


def standing_data(bundle: Bundle, concept: Document, now: datetime.datetime) -> dict[str, object]:
    """Return where a concept stands, as the panel beside an item shows it, with its drift notes.

    The facts are what `make docs-status` says of it, with when it was last written and judged;
    the notes are the bundle check's on the files it is drawn from that changed after it.
    """
    return {
        "facts": facts(
            [
                (STATUS_LABEL, concept.text_field(STATUS_KEY)),
                (TRUST_LABEL, trust_tier(concept)),
                (APPROVAL_LABEL, approval_summary(concept)),
                (STALE_LABEL, stale_since(concept, now)),
                (WRITTEN_LABEL, written_text(concept)),
                (JUDGED_LABEL, last_review_at(bundle, concept)),
            ]
        ),
        "notes": [note.message for note in drift_notes(bundle, concept)],
    }


def bundle_root_path(concept: Document) -> str:
    """Return a concept's path as a review writes it: from the bundle's root, with a slash."""
    return f"{BUNDLE_ROOT}{concept.relative_path.as_posix()}"


def answer_data(entry: dict[object, object], renderer: MarkdownIt) -> dict[str, str]:
    """Return one answer as the page shows it; a reply to an ask comes rendered as well."""
    reply = str(entry.get(ANSWER_KEY, "") or "").strip()
    return {
        DONE_KEY: str(entry.get(DONE_KEY, "")),
        COMMIT_KEY: str(entry.get(COMMIT_KEY, "")),
        AT_KEY: str(entry.get(AT_KEY, "")),
        **({ANSWER_KEY: reply, ANSWER_HTML_KEY: renderer.render(reply)} if reply else {}),
    }


def answers_by_item(
    review: Document, renderer: MarkdownIt
) -> dict[tuple[str, str], dict[str, str]]:
    """Return each answer of a review by the (concept, item) it answers."""
    return {
        (str(entry.get(CONCEPT_KEY, "")), str(entry.get(ITEM_KEY, ""))): answer_data(
            entry, renderer
        )
        for entry in verdict_mappings(review, ANSWERS_KEY)
    }


def judged_path_text(
    bundle: Bundle, cases: list[EvalCase], review: Document, verdict: Verdict
) -> str:
    """Return the path a verdict's concept or case is shown under, or nothing when it names none."""
    named = concept_named(bundle, review, verdict.concept)
    if named is not None:
        return bundle_root_path(named)
    case = case_named(bundle, cases, verdict.concept)
    return case_path_text(bundle, case) if case is not None else ""


def trails(
    bundle: Bundle, cases: list[EvalCase], renderer: MarkdownIt
) -> dict[tuple[str, str], list[dict[str, object]]]:
    """Return each item's trail: every verdict on it, oldest first, with its answer if any."""
    reviews = sorted(
        (concept for concept in bundle.concepts if is_review(concept)),
        key=lambda review: (written_at(review), review.relative_path.as_posix()),
    )
    found: dict[tuple[str, str], list[dict[str, object]]] = {}
    for review in reviews:
        answers = answers_by_item(review, renderer)
        for verdict in verdicts_of(review):
            path_text = judged_path_text(bundle, cases, review, verdict)
            if not path_text:
                continue
            key = (path_text, verdict.item)
            found.setdefault(key, []).append(
                {
                    "review": bundle_root_path(review),
                    "at": written_at(review),
                    "commit": review.text_field(REVIEWED_COMMIT_KEY),
                    "verdict": verdict.verdict,
                    "item_hash": verdict.item_hash,
                    "note": verdict.note,
                    "text": verdict.text,
                    "answer": answers.get((verdict.concept, verdict.item)),
                }
            )
    return found


def earlier_commit_of(trail: list[dict[str, object]], item_hash: str) -> str:
    """Return the commit the owner's last verdict saw, when the item changed since; else nothing."""
    if not trail:
        return ""
    last_step = trail[-1]
    if last_step.get("item_hash") == item_hash:
        return ""
    return str(last_step.get("commit") or "")


def earlier_item_markdown(concept: Document, fragment: str, commit: str) -> str | None:
    """Return an item's text as the concept held it at a commit, or None when git cannot say."""
    earlier_text = text_at_commit(concept.path, commit)
    if earlier_text is None:
        return None
    earlier_document = document_from_text(earlier_text, concept.path, concept.relative_path)
    earlier_items = [item for item in items_of(earlier_document) if item.fragment == fragment]
    return earlier_items[0].markdown if earlier_items else None


def item_changes(
    concept: Document, item: Item, trail: list[dict[str, object]]
) -> list[dict[str, str]]:
    """Return the words that changed since the owner judged an item, when git has that text."""
    commit = earlier_commit_of(trail, item.item_hash)
    if not commit:
        return []
    earlier_markdown = earlier_item_markdown(concept, item.fragment, commit)
    return word_changes(earlier_markdown, item.markdown) if earlier_markdown is not None else []


def case_changes(
    case: EvalCase, case_text: str, trail: list[dict[str, object]]
) -> list[dict[str, str]]:
    """Return the words of a case that changed since the owner judged it, when git has the text."""
    commit = earlier_commit_of(trail, text_hash(case_text))
    if not commit:
        return []
    earlier_text = text_at_commit(case.path, commit)
    return word_changes(earlier_text.strip(), case_text) if earlier_text is not None else []


def concept_data(
    bundle: Bundle,
    concept: Document,
    renderer: MarkdownIt,
    item_trails: dict[tuple[str, str], list[dict[str, object]]],
    now: datetime.datetime,
) -> dict[str, object]:
    """Return one concept as the page shows it: what it is, where it stands, and its items."""
    path_text = bundle_root_path(concept)
    return {
        "path": path_text,
        "type": concept.text_field(TYPE_KEY),
        "title": title_of(concept),
        "status": concept.text_field(STATUS_KEY),
        "approval": approval_summary(concept),
        "hash": approved_sha256(concept),
        "standing": standing_data(bundle, concept, now),
        "items": [
            {
                **asdict(item),
                "html": item_html(item, renderer),
                "facts": facts_of(concept, item),
                "trail": item_trails.get((path_text, item.fragment), []),
                "changes": item_changes(
                    concept, item, item_trails.get((path_text, item.fragment), [])
                ),
            }
            for item in items_of(concept)
        ],
    }


def case_concept_data(
    bundle: Bundle,
    case: EvalCase,
    renderer: MarkdownIt,
    item_trails: dict[tuple[str, str], list[dict[str, object]]],
    evals_directory: Path | None,
) -> dict[str, object]:
    """Return one eval case as the page shows it: a file of the suite with one item, its YAML."""
    path_text = case_path_text(bundle, case)
    case_text = case.path.read_text(encoding="utf-8").strip()
    fields = yaml_mapping(case_text)
    item = item_from(
        fragment=case.case_id,
        kind=CASE_KIND,
        identifier=case.case_id,
        heading=str(fields.get(CASE_STATEMENT_KEY, "")).strip(),
        markdown=case_text,
        line_number=1,
    )
    return {
        "path": path_text,
        "type": CASE_TYPE,
        "title": case.case_id,
        "status": case.tier,
        "approval": CASE_APPROVAL,
        "hash": item.item_hash,
        "evidence": case_evidence(evals_directory, case.case_id),
        "items": [
            {
                **asdict(item),
                "html": as_written_html(case_text, renderer),
                "facts": case_facts(case, item.heading),
                "trail": item_trails.get((path_text, item.fragment), []),
                "changes": case_changes(
                    case, case_text, item_trails.get((path_text, item.fragment), [])
                ),
            }
        ],
    }


def json_file_mapping(json_file: Path) -> dict[str, object] | None:
    """Return the object a JSON file holds, or None when it is not there, not JSON, or no object."""
    if not json_file.is_file():
        return None
    try:
        loaded: object = json.loads(json_file.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None
    return loaded if isinstance(loaded, dict) else None


def text_of(value: object) -> str:
    """Return a value of a report as text, and nothing for a value that is not there."""
    return "" if value is None else str(value)


def last_run_data(evals_directory: Path, case_id: str) -> dict[str, object] | None:
    """Return the last run's verdict on a case, as the suite's report wrote it, or None."""
    results = json_file_mapping(evals_directory / RESULTS_FILE)
    case_results = results.get("cases") if results is not None else None
    found = [
        case_result
        for case_result in (case_results if isinstance(case_results, list) else [])
        if isinstance(case_result, dict) and text_of(case_result.get("case_id")) == case_id
    ]
    if results is None or not found:
        return None
    versions = results.get("versions")
    commit = text_of(versions.get("git_commit")) if isinstance(versions, dict) else ""
    return {
        "facts": facts(
            [
                (VERDICT_LABEL, text_of(found[0].get("status"))),
                (MODE_LABEL, text_of(results.get("mode"))),
                (MODEL_LABEL, text_of(results.get("model"))),
                (COMMIT_LABEL, commit),
            ]
        ),
        "failures": text_items(found[0].get("failures")),
    }


def recording_data(evals_directory: Path, case_id: str) -> dict[str, object] | None:
    """Return a case's recording, the model and each answer it keeps, or None without one."""
    recording = json_file_mapping(
        evals_directory / CASSETTES_DIRECTORY_NAME / f"{case_id}{CASSETTE_SUFFIX}"
    )
    if recording is None:
        return None
    exchanges = recording.get("exchanges")
    return {
        "model": text_of(recording.get("model")),
        "responses": [
            text_of(exchange.get("response"))
            for exchange in (exchanges if isinstance(exchanges, list) else [])
            if isinstance(exchange, dict)
        ],
    }


def case_evidence(evals_directory: Path | None, case_id: str) -> dict[str, object]:
    """Return what the suite holds on a case beyond its YAML: its last run, and its recording."""
    if evals_directory is None:
        return {"run": None, "recording": None}
    return {
        "run": last_run_data(evals_directory, case_id),
        "recording": recording_data(evals_directory, case_id),
    }


def as_written_html(case_text: str, renderer: MarkdownIt) -> str:
    """Return a case's YAML as the page shows it: under "As written", the table above it."""
    fenced = renderer.render(f"{YAML_FENCE_OPENING}\n{case_text}\n{FENCE_CLOSING}")
    return f"{AS_WRITTEN_OPENING}{fenced}{AS_WRITTEN_CLOSING}"


def trace_lines(trace: Trace) -> list[dict[str, object]]:
    """Return the trace's report line by line: how deep each line is, and the first id it names."""
    found: list[dict[str, object]] = []
    for line in trace_report(trace):
        stripped = line.lstrip(" ")
        matched = ID_PATTERN.search(stripped)
        found.append(
            {
                "depth": (len(line) - len(stripped)) // len(TRACE_INDENT),
                "identifier": matched.group("identifier") if matched is not None else "",
                "text": stripped,
            }
        )
    return found


def reviewed_concepts(bundle: Bundle) -> list[Document]:
    """Return the concepts the page shows, in the ladder's order of types, then of their paths."""
    reviewed = [
        concept
        for concept in bundle.concepts
        if concept.frontmatter_problem is None and concept.text_field(TYPE_KEY) in REVIEWED_TYPES
    ]
    return sorted(
        reviewed,
        key=lambda concept: (
            REVIEWED_TYPES.index(concept.text_field(TYPE_KEY)),
            concept.relative_path.as_posix(),
        ),
    )


def dashboard_data(
    trace: Trace,
    owner_id: str,
    commit: str,
    now: datetime.datetime,
    evals_directory: Path | None = None,
) -> dict[str, object]:
    """Return everything the page shows, as plain data: the concepts, then the cases, the trace.

    With the eval suite's directory, each case carries its last run and its recording too. The
    commits are read afresh, since the review server builds the page again in one process.
    """
    forget_commits()
    bundle = trace.bundle
    renderer = markdown_renderer()
    item_trails = trails(bundle, trace.cases, renderer)
    return {
        "owner": owner_id,
        "commit": commit,
        "generated_at": now.strftime(WRITTEN_TIME_FORMAT),
        "bundle": bundle.directory.as_posix(),
        "concepts": [
            *(
                concept_data(bundle, concept, renderer, item_trails, now)
                for concept in reviewed_concepts(bundle)
            ),
            *(
                case_concept_data(bundle, case, renderer, item_trails, evals_directory)
                for case in trace.cases
            ),
        ],
        "trace": trace_lines(trace),
    }


def draws_diagrams(data: dict[str, object]) -> bool:
    """Return whether an item of the page holds a Mermaid block, which the library draws."""
    concepts = data.get("concepts")
    return isinstance(concepts, list) and any(
        MERMAID_BLOCK_MARK in str(item.get("html", ""))
        for concept in concepts
        if isinstance(concept, dict)
        for item in concept.get("items", [])
        if isinstance(item, dict)
    )


def library_block(data: dict[str, object]) -> str:
    """Return the script element of the Mermaid library for a page with a diagram, else nothing."""
    if not draws_diagrams(data):
        return ""
    library_text = MERMAID_LIBRARY_FILE.read_text(encoding="utf-8")
    escaped_library = SCRIPT_END_PATTERN.sub(r"<\\/\1", library_text)
    return f'<script id="mermaid-library">{escaped_library}</script>'


def render_page(data: dict[str, object], *, served: bool = False) -> str:
    """Return the page with the data in its JSON block, the library when a diagram needs it.

    Served from the project, the page's policy lets it post to its own address.
    """
    page_file_text = PAGE_FILE.read_text(encoding="utf-8")
    page_text = page_file_text.replace(FILE_POLICY, SERVED_POLICY, 1) if served else page_file_text
    data_text = DATA_BLOCK_END_PATTERN.sub(r"<\\/", json.dumps(data, ensure_ascii=False))
    # The page is split at the data first, so the library goes only where the page's own text
    # holds its mark, never where a document's text happened to write it.
    before_data, after_data = page_text.split(DATA_PLACEHOLDER, 1)
    after_with_library = after_data.replace(LIBRARY_PLACEHOLDER, library_block(data), 1)
    return f"{before_data}{data_text}{after_with_library}"


def dashboard_page(
    bundle: Bundle,
    evals_directory: Path | None,
    *,
    owner_id: str,
    commit: str,
    now: datetime.datetime,
    serve_token: str = "",
) -> tuple[str, int]:
    """Return the page's text and how many items it shows; with a token, the page as served.

    Raises:
        UnreadableBundleError: If the eval suite cannot be read.
    """
    trace = read_trace(bundle, evals_directory)
    data = dashboard_data(trace, owner_id, commit, now, evals_directory)
    if serve_token:
        data[SERVE_KEY] = {TOKEN_KEY: serve_token, REVIEWS_PATH_KEY: REVIEWS_PATH}
    document_items = sum(len(items_of(concept)) for concept in reviewed_concepts(bundle))
    return render_page(data, served=bool(serve_token)), document_items + len(trace.cases)


def write_dashboard(
    bundle: Bundle,
    evals_directory: Path | None,
    *,
    out_file: Path,
    owner_id: str,
    commit: str,
    now: datetime.datetime,
) -> int:
    """Write the page as a file, and return how many items it shows.

    Raises:
        UnreadableBundleError: If the eval suite cannot be read.
    """
    page_text, item_count = dashboard_page(
        bundle, evals_directory, owner_id=owner_id, commit=commit, now=now
    )
    out_file.parent.mkdir(parents=True, exist_ok=True)
    out_file.write_text(page_text, encoding="utf-8")
    return item_count
