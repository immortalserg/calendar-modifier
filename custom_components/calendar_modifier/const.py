"""Calendar Modifier constants."""

DOMAIN = "calendar_modifier"
VERSION = "0.1.0"
URL_BASE = "/calendar_modifier_frontend"
MODULE_URL = f"{URL_BASE}/calendar-modifier.js?v={VERSION}"
PRESETS = (
    "custom", "waste_lu", "holidays_lu", "holidays_fr",
    "holidays_de", "holidays_ru", "birthdays",
)
LANGUAGES = ("auto", "en", "ru", "fr", "de", "lb", "uk", "pt", "it", "es")
COLOR_MODES = ("background", "icon", "text", "none")
MATCH_MODES = ("contains", "exact", "regex")
