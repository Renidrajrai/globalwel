# UI theme and country management

## Matcha and barley theme

The shared theme is defined in `web/src/index.css` and consumed through Tailwind color utilities:

- Primary matcha: `#58734D`; hover: `#4B6542`.
- Selected backgrounds: soft matcha `#EAF0E5`.
- Main background: barley white `#FAF7F2`; warm surfaces: `#FFFDF8`.
- Borders: `#E6E2DB`; primary text: `#2B2B2B`; secondary text: `#6B6B6B`.

Use the shared `Button` component for actions. Filled primary actions and selected controls use matcha with white text. Secondary and inactive controls use dark text on a neutral surface. Text links styled as buttons use `button-link-primary` or `button-link-secondary`.

## Country management

The Countries module is intentionally not a standalone sidebar destination. Country management is available from **Manage Countries** on Demands. The previous `/countries` routes redirect to Demands and open the management drawer for existing bookmarks.

The drawer reads real records from `/resource/countries`, groups them by Europe, Gulf, and Unassigned, and supports search, status filtering, region assignment, activation, renaming, and drag ordering for users with `catalogue.manage` permission. Creation submits the country name and optional region to the existing API; the server resolves ISO codes and validates duplicates. Country deactivation restrictions remain enforced by the API.

Demand creation uses a searchable active-country picker. Its **Can’t find the country? Add a country** action opens the same manager and selects a newly created country after the API confirms success.
