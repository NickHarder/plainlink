"""The kinds a plan's `**You act:**` point may name, and how a written kind is read as one of them.

The owner acts at a point of a plan for a reason the blockers skill lists in its table: a paid run,
production, a push, a tag or a deploy, an install on their machine, a second gate run or one over
the cap, an approval, a creative call, an owner-only skill, "stand by", a credential or an account,
and a decision of theirs. Twenty different kinds were in use before this vocabulary; `plan-kind`
notes one outside it, and `make blockers` groups the points ahead by it. This module imports no
third-party package, so `scripts/blockers.py` can read it without the bundle check's PyYAML.
"""

from __future__ import annotations

import re
from typing import Final

# Each kind, with the words a written kind is read by: `(a push, a tag)` is a push and a tag.
KIND_WORDS: Final[dict[str, tuple[str, ...]]] = {
    "decision": ("decision", "decide", "call"),
    "creative": ("creative", "wording", "look", "pacing"),
    "push": ("push", "git"),
    "tag": ("tag",),
    "deploy": ("deploy", "release", "merge"),
    "approval": ("approval", "approve", "review"),
    "paid run": ("paid", "pay", "cost", "price", "dollar", "pennies"),
    "install": ("install",),
    "production": ("production",),
    "gate run": ("gate run", "second run", "over the cap", "gate"),
    "owner-only skill": ("skill", "kickoff", "by name"),
    "stand by": ("stand by",),
    "on your machine": ("your machine", "your mac", "in safari", "in chrome", "your clone"),
    "credential": ("credential", "key", "account", "login", "access", "secret"),
}
OTHER_KIND: Final = "other"
KIND_PATTERN: Final = re.compile(r"\(([a-z][a-z ,/-]*)\)")
PART_SEPARATOR_PATTERN: Final = re.compile(r",|/| or | and |;")
ARTICLE_PATTERN: Final = re.compile(r"^(?:a|an|the|any|your|their)\s+")
VOCABULARY_TEXT: Final = ", ".join(KIND_WORDS)


def parts_of(kind_text: str) -> list[str]:
    """Return the parts of a written kind, `a push, a tag` as `push` and `tag`."""
    parts = [
        ARTICLE_PATTERN.sub("", part.strip()) for part in PART_SEPARATOR_PATTERN.split(kind_text)
    ]
    return [part for part in parts if part]


def kind_of_part(part: str) -> str | None:
    """Return the vocabulary kind a written part is read as, by its longest word; None for none."""
    matches = [
        (len(word), kind)
        for kind, words in KIND_WORDS.items()
        for word in words
        if re.search(rf"\b{re.escape(word)}", part)
    ]
    return max(matches)[1] if matches else None


def kinds_of(kind_text: str) -> list[str]:
    """Return the vocabulary kinds a written kind names, in the order written; `other` for none."""
    read = [kind_of_part(part) for part in parts_of(kind_text)]
    found = [kind for kind in read if kind is not None]
    return list(dict.fromkeys(found)) if found else [OTHER_KIND]


def parts_outside_the_vocabulary(kind_text: str) -> list[str]:
    """Return the parts of a written kind that name none of the vocabulary's kinds."""
    return [part for part in parts_of(kind_text) if kind_of_part(part) is None]


def first_kind_in(text: str) -> str:
    """Return the first vocabulary kind a point's text names in parentheses, `other` for none."""
    matched = KIND_PATTERN.search(text)
    return kinds_of(matched.group(1))[0] if matched else OTHER_KIND
