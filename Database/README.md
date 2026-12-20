# Βάση δεδομένων – Culture Trip in Europe

**Έκδοση σχήματος:** v2 · **Σύστημα:** MySQL 8 · **Μηχανή:** InnoDB · **Κωδικοποίηση:** utf8mb4

5 πίνακες: `users`, `routes`, `capitals`, `items`, `stops`.

## Διάγραμμα οντοτήτων-σχέσεων (ER)

```mermaid
erDiagram
    users ||--o{ routes : "δημιουργεί"
    routes ||--o{ stops : "περιέχει"
    items ||--o{ stops : "εμφανίζεται σε"
    capitals ||--o{ items : "σχετίζεται με"

    users {
        bigint user_id PK
        varchar email UK "254, NOT NULL"
        varchar password_hash "255, NOT NULL"
        varchar display_name "80, NULL"
        datetime created_at "NOT NULL"
        datetime last_login_at "NULL"
    }

    routes {
        bigint route_id PK
        bigint user_id FK "NOT NULL"
        varchar title "150, NOT NULL"
        text description "NULL"
        datetime created_at "NOT NULL"
        datetime updated_at "NOT NULL"
    }

    capitals {
        smallint capital_id PK
        varchar slug UK "40, NOT NULL"
        varchar name_el UK "80, NOT NULL"
        varchar name_en "80, NOT NULL"
        varchar country_el "80, NOT NULL"
        char country_code UK "2, NOT NULL"
    }

    items {
        bigint item_id PK
        varchar europeana_id UK "255, NOT NULL"
        smallint capital_id FK "NOT NULL"
        varchar title "500, NOT NULL"
        text description "NULL"
        varchar creator "255, NULL"
        varchar date_text "100, NULL"
        smallint year "NULL"
        enum media_type "NOT NULL"
        varchar data_provider "255, NULL"
        varchar thumbnail_url "2048, NULL"
        varchar source_url "2048, NULL"
        varchar rights_url "255, NULL"
        datetime created_at "NOT NULL"
    }

    stops {
        bigint stop_id PK
        bigint route_id FK "NOT NULL"
        bigint item_id FK "NOT NULL"
        int position "NOT NULL, >= 1"
        datetime added_at "NOT NULL"
    }
```

## Πίνακες

### users

Οι εγγεγραμμένοι χρήστες.

| Πεδίο | Τύπος | Κανόνες |
|---|---|---|
| `user_id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT |
| `email` | VARCHAR(254) | NOT NULL, UNIQUE |
| `password_hash` | VARCHAR(255) | NOT NULL. Μόνο το hash του κωδικού, το παράγει το backend |
| `display_name` | VARCHAR(80) | NULL |
| `created_at` | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| `last_login_at` | DATETIME | NULL |

### routes

Οι προσωπικές πολιτιστικές διαδρομές.

| Πεδίο | Τύπος | Κανόνες |
|---|---|---|
| `route_id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT |
| `user_id` | BIGINT UNSIGNED | NOT NULL, FK → `users.user_id`, ON DELETE CASCADE |
| `title` | VARCHAR(150) | NOT NULL |
| `description` | TEXT | NULL |
| `created_at` | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP |

### capitals

Οι 15 ευρωπαϊκές πρωτεύουσες. Δεδομένα αναφοράς: μπαίνουν με migration, όχι με τα δοκιμαστικά δεδομένα.

| Πεδίο | Τύπος | Κανόνες |
|---|---|---|
| `capital_id` | SMALLINT UNSIGNED | PK, AUTO_INCREMENT |
| `slug` | VARCHAR(40) | NOT NULL, UNIQUE (π.χ. `athens`, όπως στο frontend) |
| `name_el` | VARCHAR(80) | NOT NULL, UNIQUE (π.χ. `Αθήνα`) |
| `name_en` | VARCHAR(80) | NOT NULL (π.χ. `Athens`, για την αναζήτηση στην Europeana) |
| `country_el` | VARCHAR(80) | NOT NULL (π.χ. `Ελλάδα`) |
| `country_code` | CHAR(2) | NOT NULL, UNIQUE (ISO 3166-1, π.χ. `GR`) |

### items

Τοπικό αντίγραφο των τεκμηρίων της Europeana που έχουν μπει σε διαδρομές. Χάρη σε αυτό, οι διαδρομές εμφανίζονται και όταν η Europeana δεν απαντά.

| Πεδίο | Τύπος | Κανόνες |
|---|---|---|
| `item_id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT |
| `europeana_id` | VARCHAR(255) | NOT NULL, UNIQUE (π.χ. `/2021733/CHART_GCA1___21_`) |
| `capital_id` | SMALLINT UNSIGNED | NOT NULL, FK → `capitals.capital_id`, ON DELETE RESTRICT |
| `title` | VARCHAR(500) | NOT NULL |
| `description` | TEXT | NULL |
| `creator` | VARCHAR(255) | NULL |
| `date_text` | VARCHAR(100) | NULL. Η χρονολογία όπως τη δίνει η Europeana (π.χ. `c. 1900`) |
| `year` | SMALLINT | NULL. Αριθμητικό έτος, για ταξινόμηση και φίλτρα |
| `media_type` | ENUM('IMAGE','TEXT','VIDEO','SOUND','3D') | NOT NULL |
| `data_provider` | VARCHAR(255) | NULL. Ο φορέας που παρέχει το τεκμήριο |
| `thumbnail_url` | VARCHAR(2048) | NULL. Μικρογραφία για λίστες και διαδρομές |
| `source_url` | VARCHAR(2048) | NULL. Σελίδα του τεκμηρίου στον πάροχο |
| `rights_url` | VARCHAR(255) | NULL. Άδεια χρήσης |
| `created_at` | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP |

Ο σύνδεσμος «Προβολή στη Europeana» δεν αποθηκεύεται. Προκύπτει από το `europeana_id`.

### stops

Οι στάσεις: ποιο τεκμήριο βρίσκεται σε ποια διαδρομή και σε ποια θέση.

| Πεδίο | Τύπος | Κανόνες |
|---|---|---|
| `stop_id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT |
| `route_id` | BIGINT UNSIGNED | NOT NULL, FK → `routes.route_id`, ON DELETE CASCADE |
| `item_id` | BIGINT UNSIGNED | NOT NULL, FK → `items.item_id`, ON DELETE RESTRICT |
| `position` | INT UNSIGNED | NOT NULL, CHECK (`position` >= 1) |
| `added_at` | DATETIME | NOT NULL, DEFAULT CURRENT_TIMESTAMP |

Περιορισμοί:

- `UNIQUE (route_id, item_id)`: το ίδιο τεκμήριο δεν μπαίνει δύο φορές στην ίδια διαδρομή.
- `UNIQUE (route_id, position)`: δύο στάσεις της ίδιας διαδρομής δεν έχουν την ίδια θέση.

## Σχέσεις

| Σχέση | Είδος | Σημασία |
|---|---|---|
| `users` → `routes` | 1 προς πολλά | Ένας χρήστης έχει πολλές διαδρομές. Η διαγραφή χρήστη διαγράφει τις διαδρομές του. |
| `routes` → `stops` | 1 προς πολλά | Μια διαδρομή έχει πολλές στάσεις. Η διαγραφή διαδρομής διαγράφει τις στάσεις της. |
| `items` → `stops` | 1 προς πολλά | Ένα τεκμήριο εμφανίζεται σε πολλές διαδρομές. Δεν διαγράφεται όσο χρησιμοποιείται. |
| `capitals` → `items` | 1 προς πολλά | Μια πρωτεύουσα έχει πολλά τεκμήρια. Δεν διαγράφεται όσο έχει τεκμήρια. |

Η σχέση `routes` ↔ `items` είναι πολλά-προς-πολλά και υλοποιείται μέσω του `stops`.

## Κανόνες λειτουργίας

- **Αλλαγή σειράς στάσεων:** γίνεται σε μία συναλλαγή (transaction). Επειδή η MySQL ελέγχει το `UNIQUE (route_id, position)` σε κάθε γραμμή, οι θέσεις μετακινούνται πρώτα προσωρινά (π.χ. `position + 1000`) και μετά παίρνουν τις τελικές τιμές 1..n.
- **Αφαίρεση στάσης:** οι επόμενες στάσεις επαναριθμούνται, ώστε οι θέσεις να μένουν 1..n χωρίς κενά.
- **Προσθήκη στάσης:** η νέα στάση παίρνει θέση `MAX(position) + 1`, με κλείδωμα της διαδρομής (`SELECT … FOR UPDATE`) ώστε δύο ταυτόχρονα αιτήματα να μην πάρουν την ίδια θέση.
- **Αποθήκευση τεκμηρίου:** αν το `europeana_id` υπάρχει ήδη, ενημερώνεται η υπάρχουσα γραμμή (`INSERT … ON DUPLICATE KEY UPDATE`).
- **Ιδιοκτησία:** κάθε ερώτημα για διαδρομές και στάσεις φιλτράρει με `user_id`.

## Αλλαγές από την έκδοση v1

- Νέος πίνακας `capitals`. Το πεδίο `items.country` αφαιρέθηκε και αντικαταστάθηκε από το `items.capital_id`.
- Ο πίνακας `position` μετονομάστηκε σε `stops`, όπως στην περιγραφή της εφαρμογής και στα use cases.
- `users.password` → `password_hash VARCHAR(255)`. Νέα πεδία `created_at` και `last_login_at`.
- `routes`: νέα πεδία `created_at`, `updated_at` και ON DELETE CASCADE.
- `items`: μεγαλύτερα μήκη στα `title`, `creator` και `data_provider`. Το `date DATE` έγινε `date_text` και `year`. Το `media_type` έγινε ENUM. Νέα πεδία `thumbnail_url`, `source_url`, `rights_url` και `created_at`.
- `stops`: νέο `UNIQUE (route_id, position)`, νέος έλεγχος `position >= 1` και νέο πεδίο `added_at`.
- Ενιαία ονοματολογία κλειδιών: `user_id` (όχι `users_id`).
