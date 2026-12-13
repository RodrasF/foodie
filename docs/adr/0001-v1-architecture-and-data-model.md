# ADR 0001: V1 Architecture and Data Model

- **Status:** Accepted
- **Date:** 2026-12-13
- **Version:** V1

## Context

Foodie is a personal Android mobile application for tracking food and drink experiences: dine-in restaurants and bars, individual dishes and drinks, delivery orders (such as Uber Eats or Glovo), and items purchased from online stores.

The V1 architecture must satisfy the following constraints:
- Android-first mobile application built with React Native, Expo, and TypeScript.
- Local-first storage with no required backend service or paid APIs. Internet and location access are optional enhancements only.
- Support for structured categories and sub-categories, dynamic category-specific fields, multi-photo attachments, and fast search across food name, category, and place name.
- Independent reviews for both venues (restaurants, bars, cafes) and individual food or drink items, with the ability to link plate/drink reviews back to a venue and a specific venue review.
- Clear distinction between specific venues or online stores (`places`) and generic delivery or marketplace platforms (`order_sources`).
- Portable local backup and restore that includes both database records and review photos.
- Free, open-source tooling and libraries throughout the stack.

## Decision

We adopt a local-first relational SQLite database (`expo-sqlite` with Drizzle ORM), filesystem-backed local photo storage, SQLite FTS5 full-text search, and a portable `.zip` backup format combining a versioned JSON export with local image files.

---

## Data Model

### Entity Relationship Diagram

```mermaid
erDiagram
    CATEGORIES ||--o{ CATEGORIES : "parent / sub-category"
    CATEGORIES ||--o{ CATEGORY_FIELDS : "defines extra fields"
    CATEGORIES ||--o{ REVIEWS : "categorizes"
    PLACES ||--o{ REVIEWS : "located at / bought from"
    ORDER_SOURCES ||--o{ REVIEWS : "ordered via platform"
    REVIEWS ||--o{ REVIEWS : "links plates to place review"
    REVIEWS ||--o{ REVIEW_PHOTOS : "has photos"
    REVIEWS ||--o{ REVIEW_FIELD_VALUES : "stores extra values"
    CATEGORY_FIELDS ||--o{ REVIEW_FIELD_VALUES : "typed by"

    CATEGORIES {
        TEXT id PK "UUID or built-in slug"
        TEXT parent_category_id FK "Nullable (NULL = top-level)"
        TEXT name "e.g. Dish, Sushi, Pizza, Restaurant, Bar"
        TEXT entry_type "place | item"
        TEXT icon "Material icon name"
        INTEGER is_system "1 = pre-seeded, 0 = user-created"
        INTEGER sort_order
        INTEGER created_at
    }

    CATEGORY_FIELDS {
        TEXT id PK
        TEXT category_id FK
        TEXT key "e.g. abv, brewery, ambiance, price_tier"
        TEXT label "Display label"
        TEXT field_type "text | number | rating | select | boolean"
        TEXT unit "Optional e.g. %, EUR"
        TEXT options_json "Allowed choices for select type"
        INTEGER sort_order
    }

    PLACES {
        TEXT id PK
        TEXT name "e.g. Osteria Mozza, Koi Sushi, Beerwulf"
        TEXT place_type "restaurant | bar | cafe | bakery | store | online_store | other"
        TEXT address "Nullable (physical locations)"
        TEXT city "Nullable"
        TEXT website_url "Nullable (online stores or venue websites)"
        REAL latitude "Nullable (GPS / OSM)"
        REAL longitude "Nullable (GPS / OSM)"
        TEXT notes "General place notes"
        INTEGER created_at
        INTEGER updated_at
    }

    ORDER_SOURCES {
        TEXT id PK
        TEXT name UK "In-Person, Uber Eats, Glovo, Bolt Food, Amazon, Online Store..."
        INTEGER is_system "1 = pre-seeded, 0 = user-created"
        INTEGER sort_order
    }

    REVIEWS {
        TEXT id PK
        TEXT entry_type "place | item"
        TEXT title "Dish/drink name or venue name"
        TEXT category_id FK "May point to top-level or sub-category"
        REAL rating "0.5 to 5.0 (half-star steps)"
        TEXT place_id FK "Nullable (venue or online store)"
        TEXT parent_review_id FK "Nullable (links plate/drink -> venue review)"
        TEXT order_source_id FK "Nullable (generic delivery/marketplace platform)"
        TEXT notes "Free-form review text"
        INTEGER created_at "Epoch ms"
        INTEGER updated_at "Epoch ms"
    }

    REVIEW_PHOTOS {
        TEXT id PK
        TEXT review_id FK
        TEXT relative_path "File in app documentDirectory/photos/"
        INTEGER width
        INTEGER height
        TEXT caption "Nullable"
        INTEGER sort_order "0 = cover photo"
        INTEGER created_at
    }

    REVIEW_FIELD_VALUES {
        TEXT id PK
        TEXT review_id FK
        TEXT field_id FK
        TEXT value_text "String / select / formatted value"
        REAL value_number "Numeric value for sorting & filtering"
    }
```

### Key Modeling Constraints

- **Sibling Category Uniqueness:** Enforced on `(COALESCE(parent_category_id, ''), LOWER(name))` so sibling categories cannot collide while allowing flexible naming across different parents.
- **Rating Scale:** `REVIEWS.rating` stores values from `0.5` to `5.0` in `0.5` increments.
- **Timestamps:** `created_at` and `updated_at` are stored as Unix epoch milliseconds (`INTEGER`) for deterministic sorting and timezone-safe formatting.
- **Photo Storage:** Image binaries are resized, compressed, and saved under the app's local `documentDirectory/photos/` folder. SQLite stores only the relative path so the database stays compact and fast.

---

## Core Domain Flows

### Separating `PLACES` and `ORDER_SOURCES`

`PLACES` identifies the specific venue or merchant (physical restaurant, bar, cafe, store, or online store with a `website_url`). `ORDER_SOURCES` identifies the generic platform or channel used to obtain the item (In-Person, Uber Eats, Glovo, Bolt Food, Amazon, Online Store, etc.).

| Experience | `PLACES` | `ORDER_SOURCES` | `REVIEWS` | Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Dine-in restaurant + plates** | `Osteria Mozza` (`restaurant`) | `In-Person` | 1. `entry_type='place'`, `category='Restaurant'`, `place_id=osteria`<br>2. `entry_type='item'`, `category='Dish > Pasta'`, `place_id=osteria`, `parent_review_id=#1` | Searching the restaurant finds both the venue review and linked plates. Searching a dish finds the plate independently with a link back to the venue review. |
| **Bar visit + drinks** | `Red Frog` (`bar`) | `In-Person` | 1. `entry_type='place'`, `category='Bar'`, `place_id=red_frog`<br>2. `entry_type='item'`, `category='Drink > Cocktail'`, `place_id=red_frog`, `parent_review_id=#1` | Bar review captures bar-specific fields and displays all linked drinks from that visit. |
| **Delivery order** | `Koi Sushi Lab` (`restaurant`) | `Uber Eats` | `entry_type='item'`, `category='Dish > Sushi'`, `place_id=koi`, `order_source_id='uber-eats'`, `parent_review_id=NULL` | Grouped under the restaurant in Places and searchable by restaurant name, `Dish`, `Sushi`, or delivery platform. |
| **Online store purchase** | `Beerwulf` (`online_store`, `website_url='https://www.beerwulf.com'`) | `Online Store` | `entry_type='item'`, `category='Beer'`, `place_id=beerwulf`, `order_source_id='online-store'` | Displays a clickable store URL. Filtering by `Ordered From -> Online Store` dynamically lists saved `online_store` places as sub-filters without duplicating records. |

---

## Category Hierarchy and Dynamic Fields

### Hierarchy Rules

- **Two-Level Maximum:** Categories support a top-level parent and one level of sub-categories (`parent_category_id`), keeping navigation and filter UI predictable.
- **Field Inheritance:** A review assigned to a sub-category (for example, `Dish -> Sushi`) inherits all `CATEGORY_FIELDS` from its parent (`Dish`) plus any fields defined specifically on the sub-category (`Sushi`).
- **Parent-Aware Filtering:** Filtering by a parent category (`Dish`) matches reviews assigned directly to `Dish` as well as any of its sub-categories (`Sushi`, `Pizza`, `Mexican`, etc.). Filtering by a sub-category narrows strictly to that sub-category.
- **Extensibility:** Users can create custom categories, sub-categories, and extra fields from Settings.

### Default Pre-Seeded Categories

**Place Categories (`entry_type = 'place'`)**
- **Restaurant:** `Cuisine`, `Ambiance (1-5)`, `Service (1-5)`, `Price Tier ($-$$$$)`, `Would Return (Yes/No)`
- **Bar** (sub-categories: `Cocktail Bar`, `Craft Beer Bar`, `Wine Bar`, `Pub`): `Ambiance (1-5)`, `Drink Selection (1-5)`, `Service (1-5)`, `Price Tier ($-$$$$)`, `Would Return (Yes/No)`
- **Cafe:** `Ambiance (1-5)`, `Coffee Quality (1-5)`, `Wi-Fi / Work Friendly (Yes/No)`, `Price Tier ($-$$$$)`

**Food and Drink Categories (`entry_type = 'item'`)**
- **Dish** (inherited fields: `Price`, `Portion`, `Course`, `Dietary`):
  - `Sushi`: `Pieces`, `Freshness (1-5)`
  - `Pizza`: `Style`, `Crust (1-5)`
  - `Burger`: `Patty Type`, `Doneness`
  - `Pasta`
  - `Mexican`: `Spice Level (1-5)`
  - `Ramen`: `Broth`, `Spice Level (1-5)`
  - `Tapas`
  - `Seafood`
  - `BBQ`
- **Beer:** `Brewery`, `Style`, `ABV (%)`, `Serving (Draft / Bottle / Can)`
- **Wine** (sub-categories: `Red`, `White`, `Rose`, `Sparkling`): `Winery`, `Varietal`, `Vintage`, `Region`
- **Coffee:** `Roaster`, `Roast Level`, `Brew Method`
- **Drink** (sub-categories: `Cocktail`, `Spirit`, `Tea`, `Soft Drink`): `Base / Spirit`, `Sweetness`, `Price`
- **Dessert** (sub-categories: `Pastry`, `Ice Cream`, `Cake`): `Sweetness`, `Price`

---

## Offline Search (SQLite FTS5)

Full-text search is backed by a SQLite FTS5 virtual table kept in sync inside repository write transactions:

```sql
CREATE VIRTUAL TABLE reviews_fts USING fts5(
  review_id UNINDEXED,
  title,
  category_name,
  parent_category_name,
  place_name,
  place_website,
  order_source_name,
  notes,
  extra_values
);
```

Prefix queries run offline in milliseconds across food names, categories, parent categories, places, websites, notes, and extra field values. FTS5 results compose with SQL `WHERE` filters (category/sub-category, entry type, order source, specific online store, minimum rating) and `ORDER BY` clauses (created date, updated date, rating, name).

---

## Local Backup and Restore

Backup and restore live in Settings and produce a single portable `.zip` archive (`foodie-backup-YYYY-MM-DD.zip`) containing:
- `backup.json`: versioned export (`schemaVersion: 1`, `exportedAt`) of all relational tables.
- `photos/*`: every local photo referenced by `review_photos`.

**Export** uses `fflate` (pure JS, MIT) with `expo-file-system` and `expo-sharing`.
**Import** uses `expo-document-picker`, extracts to a temporary cache directory, validates `backup.json`, restores image files to `documentDirectory/photos/`, and applies all database changes inside a single atomic SQLite transaction (rebuilding `reviews_fts`). Both **Merge** (add/update by ID) and **Replace All** modes are supported, with temporary files cleaned up on failure.

---

## Technology Stack

| Layer | Selection | License / Cost | Notes |
| :--- | :--- | :--- | :--- |
| **App Framework** | Expo + React Native + TypeScript (Android) | MIT / Free | Managed workflow, tested locally on Android Studio emulator. |
| **Navigation** | Expo Router | MIT / Free | File-based routes under `src/app/`, native tabs and stacks. |
| **UI and Theming** | `@expo/ui` (Jetpack Compose sheets/controls) + minimal token system (`src/theme/`) | MIT / Free | Light and Dark Mode support with muted palette and generous spacing. |
| **Database** | `expo-sqlite` + Drizzle ORM | MIT & Apache-2.0 / Free | Relational integrity, FTS5 search, typed queries, versioned migrations. |
| **Photos** | `expo-image-picker`, `expo-image-manipulator`, `expo-file-system`, `expo-image` | MIT / Free | Resized local file storage with relative paths in SQLite. |
| **Location and Links** | `expo-location`, OpenStreetMap Nominatim (optional online reverse-geocode), `Linking` | MIT & ODbL / Free | Optional GPS coordinates with manual offline fallback; clickable store URLs. |
| **Backup** | `fflate`, `expo-file-system`, `expo-sharing`, `expo-document-picker` | MIT / Free | Portable `.zip` archive with JSON data and photos. |
| **Testing** | Jest + `@testing-library/react-native` | MIT / Free | Unit and component tests covering DB queries, FTS5, filters, backups, and UI flows. |

---

## Consequences

### Positive
- Complete offline functionality and user data ownership with zero ongoing server or third-party API costs.
- Normalized category fields (`CATEGORY_FIELDS` + `REVIEW_FIELD_VALUES`) support typed numeric filtering/sorting without schema migrations when adding new categories.
- Storing photos on the filesystem keeps SQLite fast while `.zip` packaging guarantees portable backups.
- Separating `PLACES` and `ORDER_SOURCES` avoids data duplication while powering nested online-store filtering.

### Trade-offs
- Maintaining `reviews_fts` requires keeping search index updates synchronized with every review, place, category, or field-value mutation inside repository transactions.
- Large photo libraries will increase `.zip` backup file sizes; resizing and JPEG compression during capture mitigates archive bloat.
- OpenStreetMap Nominatim is rate-limited and best-effort, so location lookup must always remain optional with clean manual address entry.
