"""Validation independent of Home Assistant runtime."""
import re

from .const import COLOR_MODES, LANGUAGES, MATCH_MODES, PRESETS


class RuleError(ValueError):
    """Invalid rule."""


def validate_rule(data):
    """Normalize configuration and validate a rule before saving it."""
    rule = dict(data)
    if not str(rule.get("name", "")).strip():
        raise RuleError("invalid_name")
    rule["name"] = rule["name"].strip()
    if not rule.get("entities") or any(
        not isinstance(entity, str) or not entity.startswith("calendar.")
        for entity in rule["entities"]
    ):
        raise RuleError("invalid_entities")
    if (
        rule.get("preset") not in PRESETS
        or rule.get("language") not in LANGUAGES
        or rule.get("color_mode") not in COLOR_MODES
        or rule.get("match_mode") not in MATCH_MODES
    ):
        raise RuleError("invalid_rule")
    if rule["preset"] == "custom":
        pattern = str(rule.get("pattern", "")).strip()
        if not pattern or len(pattern) > 160:
            raise RuleError("invalid_pattern")
        rule["pattern"] = pattern
        if rule["match_mode"] == "regex":
            # A deliberately restricted subset, evaluated against bounded titles.
            # No groups, backreferences or repeated/unbounded quantifier chains.
            if re.search(r"[()]|\\[1-9]|[{}]", pattern) or len(
                re.findall(r"(?<!\\)[*+?]", pattern)
            ) > 2:
                raise RuleError("invalid_regex")
            try:
                re.compile(pattern)
            except re.error as exc:
                raise RuleError("invalid_regex") from exc
    color = rule.get("color")
    if color is not None and (
        not isinstance(color, (list, tuple))
        or len(color) != 3
        or any(type(value) is not int or not 0 <= value <= 255 for value in color)
    ):
        raise RuleError("invalid_color")
    icon = rule.get("icon")
    if icon and not re.fullmatch(r"mdi:[a-z0-9-]+", icon):
        raise RuleError("invalid_icon")
    if rule.get("replacement") and len(rule["replacement"]) > 256:
        raise RuleError("invalid_rule")
    return rule
