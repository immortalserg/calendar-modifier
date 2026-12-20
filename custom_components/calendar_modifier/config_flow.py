"""GUI configuration for one rule per Home Assistant config entry."""
import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import DOMAIN, PRESETS, LANGUAGES, COLOR_MODES, MATCH_MODES
from .rules import RuleError, validate_rule


def _select(values, translation_key):
    return selector.SelectSelector(selector.SelectSelectorConfig(
        options=list(values), translation_key=translation_key,
        mode=selector.SelectSelectorMode.DROPDOWN,
    ))


def _schema(defaults=None):
    """Each entry is a rule or preset. Set priority to resolve overlap."""
    defaults = defaults or {}
    def req(key, default):
        return vol.Required(key, default=defaults.get(key, default))

    def opt(key):
        value = defaults.get(key)
        return vol.Optional(key, description={"suggested_value": value}) if value is not None else vol.Optional(key)

    return vol.Schema({
        req("name", "Calendar rule"): selector.TextSelector(),
        req("entities", []): selector.EntitySelector(
            selector.EntitySelectorConfig(domain="calendar", multiple=True)
        ),
        req("preset", "custom"): _select(PRESETS, "preset"),
        req("enabled", True): selector.BooleanSelector(),
        req("priority", 0): selector.NumberSelector(selector.NumberSelectorConfig(
            min=0, max=1000, step=1, mode=selector.NumberSelectorMode.BOX
        )),
        req("language", "auto"): _select(LANGUAGES, "language"),
        req("translate", True): selector.BooleanSelector(),
        req("show_icon", True): selector.BooleanSelector(),
        req("color_mode", "background"): _select(COLOR_MODES, "color_mode"),
        opt("color"): selector.ColorRGBSelector(),
        opt("icon"): selector.IconSelector(),
        req("match_mode", "contains"): _select(MATCH_MODES, "match_mode"),
        opt("pattern"): selector.TextSelector(),
        opt("replacement"): selector.TextSelector(),
    })


class CalendarModifierConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Add a rule or a preset through Devices & services."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        errors = {}
        if user_input is not None:
            try:
                data = validate_rule(user_input)
            except RuleError as exc:
                errors["base"] = str(exc)
            else:
                return self.async_create_entry(title=data["name"], data=data)
        return self.async_show_form(
            step_id="user", data_schema=_schema(user_input), errors=errors
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return CalendarModifierOptions()


class CalendarModifierOptions(config_entries.OptionsFlow):
    """Edit a rule without YAML or a restart."""

    async def async_step_init(self, user_input=None):
        errors = {}
        if user_input is not None:
            try:
                data = validate_rule(user_input)
            except RuleError as exc:
                errors["base"] = str(exc)
            else:
                # The API merges entry data and options; empty fields explicitly
                # override old optional values instead of resurrecting them.
                for key in ("pattern", "replacement", "icon", "color"):
                    data.setdefault(key, None)
                return self.async_create_entry(title="", data=data)
        defaults = user_input if user_input is not None else {
            **self.config_entry.data, **self.config_entry.options,
        }
        return self.async_show_form(
            step_id="init", data_schema=_schema(defaults), errors=errors
        )
