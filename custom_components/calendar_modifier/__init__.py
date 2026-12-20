"""Register the optional Calendar Modifier frontend and authenticated config API."""
from pathlib import Path

from homeassistant.components import frontend, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant, callback
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.config_entries import ConfigEntry

from .const import DOMAIN, MODULE_URL, URL_BASE


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Register resources once per Home Assistant process."""
    hass.data[DOMAIN] = {}
    await hass.http.async_register_static_paths(
        [StaticPathConfig(URL_BASE, str(Path(__file__).parent / "frontend"), False)]
    )
    websocket_api.async_register_command(hass, websocket_rules)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Enable a rule entry; the first entry loads the frontend globally."""
    entries = hass.data[DOMAIN]
    if not entries:
        frontend.add_extra_js_url(hass, MODULE_URL)
    entries[entry.entry_id] = entry
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload only this rule, and deregister the module with the last rule."""
    entries = hass.data[DOMAIN]
    entries.pop(entry.entry_id, None)
    if not entries:
        frontend.remove_extra_js_url(hass, MODULE_URL)
    return True


@websocket_api.websocket_command({"type": "calendar_modifier/rules"})
@callback
def websocket_rules(hass, connection, msg):
    """Return enabled rules only for calendars the authenticated user may read."""
    rules = []
    for entry in hass.data.get(DOMAIN, {}).values():
        rule = {**entry.data, **entry.options}
        if not rule.get("enabled", True):
            continue
        entities = [
            entity for entity in rule.get("entities", [])
            if connection.user.permissions.check_entity(entity, POLICY_READ)
        ]
        if entities:
            rules.append({**rule, "entities": entities, "id": entry.entry_id})
    rules.sort(key=lambda item: (-item.get("priority", 0), item["id"]))
    connection.send_result(msg["id"], rules)
