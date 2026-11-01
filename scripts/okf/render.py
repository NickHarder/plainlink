"""How an item's Markdown is rendered on the review page.

CommonMark and tables, raw HTML escaped, and three things a gate document writes that CommonMark
alone would show as they are typed:

    a footnote     `[^interviews]` on a claim is a superscript mark, and the line that defines it,
                   `[^interviews]: ...`, a note in smaller type: a concept names where a fact came
                   from that way (the `write-okf-concept` skill)
    a task box     `- [x]` and `- [ ]` are boxes, ticked or not, as an acceptance list is written
    a labelled line  a line that starts with a bold label (`**Effort** ...`, `**You act:** ...`)
                   starts on its own line, as a plan's phases and `**You act:**` lines are written
                   one to a line; a label in the middle of a line stays where it is

Each is a rule of the parser, so the rest of the text is rendered as before.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from typing import Final

from markdown_it import MarkdownIt
from markdown_it.common.utils import escapeHtml
from markdown_it.renderer import RendererHTML
from markdown_it.rules_block.state_block import StateBlock
from markdown_it.rules_core.state_core import StateCore
from markdown_it.rules_inline.state_inline import StateInline
from markdown_it.token import Token
from markdown_it.utils import EnvType, OptionsDict

FOOTNOTE_REFERENCE: Final = "footnote_reference"
FOOTNOTE_DEFINITION: Final = "footnote_definition"
FOOTNOTE_LABEL: Final = "footnote_label"
FOOTNOTE_CLASS: Final = "footnote"
FOOTNOTE_REFERENCE_PATTERN: Final = re.compile(r"\[\^(?P<label>[^\]\s]+)\]")
FOOTNOTE_DEFINITION_PATTERN: Final = re.compile(r"\[\^(?P<label>[^\]\s]+)\]:\s*(?P<text>.*)")
# A definition line ends the block before it, as a heading does.
FOOTNOTE_DEFINITION_ENDS: Final = ("paragraph", "reference", "blockquote", "list")
# A block indented by four spaces is code, which keeps its text as typed.
CODE_INDENT: Final = 4

TASK_BOXES: Final = "task_boxes"
TASK_CLASS: Final = "task"
TASK_BOX_PATTERN: Final = re.compile(r"\[(?P<mark>[ xX])\]\s+")
BOX_HTML: Final = '<input type="checkbox" disabled> '
TICKED_BOX_HTML: Final = '<input type="checkbox" checked disabled> '
TICK: Final = " "

LABEL_BREAKS: Final = "label_breaks"
SOFT_BREAK: Final = "softbreak"
HARD_BREAK: Final = "hardbreak"
STRONG_OPEN: Final = "strong_open"

INLINE: Final = "inline"
TEXT: Final = "text"
HTML_INLINE: Final = "html_inline"
PARAGRAPH_OPEN: Final = "paragraph_open"
PARAGRAPH_CLOSE: Final = "paragraph_close"
LIST_ITEM_OPEN: Final = "list_item_open"
CLASS_ATTRIBUTE: Final = "class"


def footnote_definition(state: StateBlock, start_line: int, end_line: int, silent: bool) -> bool:
    """Read a line `[^label]: text` as a note: a paragraph that opens with the label as its mark."""
    if state.sCount[start_line] - state.blkIndent >= CODE_INDENT:
        return False
    begin = state.bMarks[start_line] + state.tShift[start_line]
    matched = FOOTNOTE_DEFINITION_PATTERN.fullmatch(state.src[begin : state.eMarks[start_line]])
    if matched is None:
        return False
    if silent:
        return True
    state.line = start_line + 1
    opening = state.push(PARAGRAPH_OPEN, "p", 1)
    opening.attrSet(CLASS_ATTRIBUTE, FOOTNOTE_CLASS)
    opening.map = [start_line, state.line]
    label = Token(FOOTNOTE_LABEL, "sup", 0)
    label.content = matched.group("label")
    text = state.push(INLINE, "", 0)
    text.content = matched.group("text")
    text.map = [start_line, state.line]
    # The label leads the paragraph's children; the text's own are parsed in after it.
    text.children = [label]
    state.push(PARAGRAPH_CLOSE, "p", -1)
    return True


def footnote_reference(state: StateInline, silent: bool) -> bool:
    """Read `[^label]` in a line as a mark on the claim before it."""
    matched = FOOTNOTE_REFERENCE_PATTERN.match(state.src, state.pos, state.posMax)
    if matched is None:
        return False
    if not silent:
        token = state.push(FOOTNOTE_REFERENCE, "sup", 0)
        token.content = matched.group("label")
    state.pos = matched.end()
    return True


def is_a_list_items_first_line(tokens: Sequence[Token], index: int) -> bool:
    """Say whether the inline token at the index opens a list item's first paragraph."""
    return (
        index >= 2
        and tokens[index].type == INLINE
        and tokens[index - 1].type == PARAGRAPH_OPEN
        and tokens[index - 2].type == LIST_ITEM_OPEN
    )


def task_boxes(state: StateCore) -> None:
    """Show a list item that starts with `[x]` or `[ ]` as a box, ticked or not."""
    tokens = state.tokens
    for index, token in enumerate(tokens):
        if not is_a_list_items_first_line(tokens, index) or not token.children:
            continue
        first = token.children[0]
        matched = TASK_BOX_PATTERN.match(first.content) if first.type == TEXT else None
        if matched is None:
            continue
        first.content = first.content[matched.end() :]
        box = Token(HTML_INLINE, "", 0)
        box.content = BOX_HTML if matched.group("mark") == TICK else TICKED_BOX_HTML
        token.children = [box, *token.children]
        tokens[index - 2].attrSet(CLASS_ATTRIBUTE, TASK_CLASS)


def label_breaks(state: StateCore) -> None:
    """Start a line on its own when it opens with a bold label, as a phase's fields are written."""
    for token in state.tokens:
        if token.type != INLINE or not token.children:
            continue
        children = token.children
        for index, child in enumerate(children):
            # Emphasis leaves an empty text token before the label it opens.
            following = [
                later for later in children[index + 1 :] if later.type != TEXT or later.content
            ]
            if child.type == SOFT_BREAK and following and following[0].type == STRONG_OPEN:
                child.type = HARD_BREAK
                child.tag = "br"


def render_footnote_reference(
    renderer: RendererHTML, tokens: Sequence[Token], index: int, options: OptionsDict, env: EnvType
) -> str:
    """Render a footnote's mark on a claim."""
    return f'<sup class="{FOOTNOTE_CLASS}">{escapeHtml(tokens[index].content)}</sup>'


def render_footnote_label(
    renderer: RendererHTML, tokens: Sequence[Token], index: int, options: OptionsDict, env: EnvType
) -> str:
    """Render the label a note opens with, and the space before its text."""
    return f'<sup class="{FOOTNOTE_CLASS}">{escapeHtml(tokens[index].content)}</sup> '


def markdown_renderer() -> MarkdownIt:
    """Return the renderer of the page's items: CommonMark and tables, raw HTML escaped."""
    renderer = MarkdownIt("commonmark", {"html": False}).enable("table")
    renderer.block.ruler.before(
        "reference",
        FOOTNOTE_DEFINITION,
        footnote_definition,
        {"alt": list(FOOTNOTE_DEFINITION_ENDS)},
    )
    renderer.inline.ruler.before("link", FOOTNOTE_REFERENCE, footnote_reference)
    renderer.core.ruler.push(TASK_BOXES, task_boxes)
    renderer.core.ruler.push(LABEL_BREAKS, label_breaks)
    renderer.add_render_rule(FOOTNOTE_REFERENCE, render_footnote_reference)
    renderer.add_render_rule(FOOTNOTE_LABEL, render_footnote_label)
    return renderer
