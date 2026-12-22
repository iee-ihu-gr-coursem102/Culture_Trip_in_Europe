-- =====================================================================
-- schema.sql: Δημιουργία της βάσης Culture_Trip_in_Europe (σχήμα v2)
--
-- Το αρχείο αυτό το διαβάζει η εντολή:   flask import-db
-- Περιέχει την τελική μορφή της βάσης, όπως προκύπτει από τα αρχεία
-- του φακέλου Database/migrations/ (001, 002, ...).
-- Σε κάθε νέο migration ενημερώνεται και αυτό το αρχείο.
--
-- Τρέχει σε ΚΕΝΗ βάση. Αν οι πίνακες υπάρχουν ήδη, βγάζει σφάλμα
-- "Table already exists".
-- =====================================================================

CREATE DATABASE IF NOT EXISTS culture_trip_in_europe
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE culture_trip_in_europe;


-- ---------------------------------------------------------------------
-- Migration 001: πίνακες
-- ---------------------------------------------------------------------

CREATE TABLE users (
    user_id         BIGINT UNSIGNED NOT NULL    AUTO_INCREMENT,
    email           VARCHAR(254)    NOT NULL,
    password_hash   VARCHAR(255)    NOT NULL,
    display_name    VARCHAR(80)     NULL,
    created_at      DATETIME        NOT NULL    DEFAULT CURRENT_TIMESTAMP,
    last_login_at   DATETIME        NULL,

    PRIMARY KEY (user_id),
    CONSTRAINT uq_users_email   UNIQUE (email) 
)   ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci; 


CREATE TABLE routes (
  route_id     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      BIGINT UNSIGNED NOT NULL,
  title        VARCHAR(150)    NOT NULL,
  description  TEXT            NULL,
  created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                        ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (route_id),
  CONSTRAINT fk_routes_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE capitals (
  capital_id    SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug          VARCHAR(40)       NOT NULL,   -- π.χ. athens (όπως στο frontend)
  name_el       VARCHAR(80)       NOT NULL,   -- π.χ. Αθήνα
  name_en       VARCHAR(80)       NOT NULL,   -- π.χ. Athens (για την Europeana)
  country_el    VARCHAR(80)       NOT NULL,   -- π.χ. Ελλάδα
  country_code  CHAR(2)           NOT NULL,   -- ISO 3166-1, π.χ. GR

  PRIMARY KEY (capital_id),
  CONSTRAINT uq_capitals_slug         UNIQUE (slug),
  CONSTRAINT uq_capitals_name_el      UNIQUE (name_el),
  CONSTRAINT uq_capitals_country_code UNIQUE (country_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE items (
  item_id        BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT,
  europeana_id   VARCHAR(255)      NOT NULL,  -- π.χ. /2021733/CHART_GCA1___21_
  capital_id     SMALLINT UNSIGNED NOT NULL,
  title          VARCHAR(500)      NOT NULL,
  description    TEXT              NULL,
  creator        VARCHAR(255)      NULL,
  date_text      VARCHAR(100)      NULL,      -- όπως τη δίνει η Europeana, π.χ. c. 1900
  year           SMALLINT          NULL,      -- αριθμητικό έτος, για ταξινόμηση/φίλτρα
  media_type     ENUM('IMAGE','TEXT','VIDEO','SOUND','3D') NOT NULL,
  data_provider  VARCHAR(255)      NULL,
  thumbnail_url  VARCHAR(2048)     NULL,
  source_url     VARCHAR(2048)     NULL,
  rights_url     VARCHAR(255)      NULL,
  created_at     DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (item_id),
  CONSTRAINT uq_items_europeana_id UNIQUE (europeana_id),
  CONSTRAINT fk_items_capital
    FOREIGN KEY (capital_id) REFERENCES capitals (capital_id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE stops (
  stop_id   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  route_id  BIGINT UNSIGNED NOT NULL,
  item_id   BIGINT UNSIGNED NOT NULL,
  position  INT UNSIGNED    NOT NULL,
  added_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (stop_id),

  -- το ίδιο τεκμήριο μία φορά σε κάθε διαδρομή
  CONSTRAINT uq_stops_route_item     UNIQUE (route_id, item_id),
  -- κάθε θέση μιας διαδρομής έχει μία μόνο στάση
  CONSTRAINT uq_stops_route_position UNIQUE (route_id, position),
  -- οι θέσεις ξεκινούν από το 1
  CONSTRAINT ck_stops_position       CHECK (position >= 1),

  CONSTRAINT fk_stops_route
    FOREIGN KEY (route_id) REFERENCES routes (route_id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_stops_item
    FOREIGN KEY (item_id) REFERENCES items (item_id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- Migration 002: οι 15 πρωτεύουσες
-- ---------------------------------------------------------------------
INSERT INTO capitals (slug, name_el, name_en, country_el, country_code) VALUES
  ('amsterdam', 'Άμστερνταμ',  'Amsterdam', 'Ολλανδία',          'NL'),
  ('berlin',    'Βερολίνο',    'Berlin',    'Γερμανία',          'DE'),
  ('madrid',    'Μαδρίτη',     'Madrid',    'Ισπανία',           'ES'),
  ('stockholm', 'Στοκχόλμη',   'Stockholm', 'Σουηδία',           'SE'),
  ('london',    'Λονδίνο',     'London',    'Ηνωμένο Βασίλειο',  'GB'),
  ('paris',     'Παρίσι',      'Paris',     'Γαλλία',            'FR'),
  ('warsaw',    'Βαρσοβία',    'Warsaw',    'Πολωνία',           'PL'),
  ('brussels',  'Βρυξέλλες',   'Brussels',  'Βέλγιο',            'BE'),
  ('vienna',    'Βιέννη',      'Vienna',    'Αυστρία',           'AT'),
  ('rome',      'Ρώμη',        'Rome',      'Ιταλία',            'IT'),
  ('prague',    'Πράγα',       'Prague',    'Τσεχία',            'CZ'),
  ('helsinki',  'Ελσίνκι',     'Helsinki',  'Φινλανδία',         'FI'),
  ('budapest',  'Βουδαπέστη',  'Budapest',  'Ουγγαρία',          'HU'),
  ('tallinn',   'Ταλίν',       'Tallinn',   'Εσθονία',           'EE'),
  ('athens',    'Αθήνα',       'Athens',    'Ελλάδα',            'GR');
