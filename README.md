# Calendar Modifier

A standalone custom integration for Home Assistant's built-in Calendar panel. Modify the **presentation**, never the contents, of selected calendars. No dependency on TrashCard Plus, no manual JavaScript download or configuration.yaml changes.

## Install

1. In HACS, open **Custom repositories** and add `https://github.com/immortalserg/calendar-modifier` as **Integration**.
2. Download Calendar Modifier and restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration → Calendar Modifier**.
4. Add a rule: select one or several calendar entities and a preset (or a custom pattern). Refresh the browser, then open the standard Calendar from the sidebar.

Each config entry represents one independently configurable rule. Add more entries for different calendars or overlapping rules. Select **Configure** to edit any rule. Higher priority wins; at equal priority a custom rule wins over a preset. Disabled rules do nothing. Changes are read when opening the calendar and approximately every five seconds while viewing it.

## Presets

- Luxembourg waste collection (eight categories).
- Holidays of Luxembourg, France, Germany and Russia (common holiday names, including selected regional holidays).
- Birthdays (preserves a person's name when the title has additional text).
- Custom rules: event title contains, exact match, or simple regular expression (no groups, backreferences or braces, at most two quantifiers).

Presets recognize existing holiday events by their names, not dates. They do **not** create holiday events or calendars and do not claim to be comprehensive official holiday schedules. Unknown or differently named holidays can be handled with custom rules.

Event labels support English, Russian, French, German, Luxembourgish, Ukrainian, Portuguese, Italian and Spanish. Automatic language follows the signed-in user's HA language. Unknown labels are left untouched. Custom replacement titles are stored literally; this is not a machine-translation service.

## Appearance

Choose background color, icon color, text color, or no color. For each rule pick a custom RGB color from the palette and an MDI icon, or keep preset defaults. Translation and icons can be independently disabled. To change one holiday's color inside a preset, create a custom rule for its title with a higher priority.

The module is registered by the integration, and does not send calendar data outside Home Assistant. The WebSocket config endpoint only returns rules targeting entities the authenticated user may read. It never writes calendar events.

## Notes

Home Assistant 2026.2 or newer. The optional module uses the calendar frontend's internal FullCalendar instance and supports its legacy and newer rendering structures; Home Assistant frontend changes may require updates. The first release is experimental: automated tests cover rule matching, localization, color, input validation and rendering-hook behavior; live Home Assistant installation is not yet verified.

If you installed TrashCard Plus's optional calendar JS previously, remove that module from `frontend.extra_module_url` before using Calendar Modifier to avoid competing rendering hooks. The TrashCard Plus dashboard card and badges can stay installed.

## Development

```sh
npm test
python -m unittest discover -s tests -p 'test_*.py'
python -m compileall -q custom_components
```
