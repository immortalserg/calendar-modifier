"""Unit tests for validation without importing Home Assistant runtime."""
import importlib.util
import pathlib
import sys
import types
import unittest

ROOT = pathlib.Path(__file__).parents[1] / "custom_components" / "calendar_modifier"
package = types.ModuleType("calendar_modifier")
package.__path__ = [str(ROOT)]
sys.modules["calendar_modifier"] = package
from calendar_modifier.rules import validate_rule, RuleError

BASE = {
    "name": "  My rule ", "entities": ["calendar.holidays"], "preset": "custom",
    "language": "auto", "color_mode": "background", "match_mode": "contains",
    "pattern": "Noël", "color": [255, 0, 0], "icon": "mdi:pine-tree",
}

class ValidationTests(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(validate_rule(BASE)["name"], "My rule")

    def test_rules(self):
        for changes in [
            {"entities": []}, {"entities": ["sensor.test"]}, {"pattern": ""},
            {"color": [256, 0, 0]}, {"icon": "invalid"}, {"language": "foo"},
            {"match_mode": "regex", "pattern": "(a+)+"},
            {"match_mode": "regex", "pattern": "["},
        ]:
            with self.subTest(changes=changes):
                with self.assertRaises(RuleError):
                    validate_rule({**BASE, **changes})

    def test_preset_without_custom_pattern(self):
        rule = {**BASE, "preset": "holidays_lu"}
        rule.pop("pattern")
        self.assertEqual(validate_rule(rule)["preset"], "holidays_lu")

if __name__ == "__main__":
    unittest.main()
