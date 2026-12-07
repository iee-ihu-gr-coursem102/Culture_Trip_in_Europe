ΑΡΧΙΚΟΣ ΣΧΕΔΙΑΣΜΟΣ ΒΑΣΗΣ ΔΕΔΟΜΕΝΩΝ
4 Πίνακες 

users
|      Πεδίο          |      Τύπος          |      Κανόνες             |   |   |
|---------------------|---------------------|--------------------------|---|---|
|     users_id        |     BIGINT          |     PK                   |   |   |
|     email           |     VARCHAR(254)    |     NOT NULL, UNIQUE     |   |   |
|     password        |     VARCHAR         |     NOT NULL             |   |   |
|     display_name    |     VARCHAR(80)     |     προαιρετικό          |   |   |


routes
|      Πεδίο         |      Τύπος          |      Κανόνες       |   |   |
|--------------------|---------------------|--------------------|---|---|
|     route_id       |     PK              |                    |   |   |
|     user_id        |     FK → users      |     NOT NULL       |   |   |
|     title          |     VARCHAR(150)    |     NOT NULL       |   |   |
|     description    |     TEXT            |     προαιρετικό    |   |   |


items
|      Πεδίο            |      Σχόλιο                              |      Κανόνες       |   |   |
|-----------------------|------------------------------------------|--------------------|---|---|
|     item_id           |     PK                                   |                    |   |   |
|     europeana_id      |     NOT NULL, UNIQUE                     |     NOT NULL       |   |   |
|     title,            |                                          |     NOT NULL       |   |   |
|     description       |                                          |     προαιρετικό    |   |   |
|     creator           |                                          |                    |   |   |
|     date              |                                          |                    |   |   |
|     media_type        |     IMAGE / TEXT / VIDEO / SOUND / 3D    |                    |   |   |
|     data_provider     |     πηγή                                 |                    |   |   |
|     country           |     προέλευση                            |                    |   |   |


position
|      Πεδίο         |      Κανόνες         |   |
|--------------------|----------------------|---|
|     position_id    |     PK               |   |
|     route_id       |     FK → routes,     |   |
|     item_id        |     FK → items,      |   |
|     position       |     INT,             |   |


Περιορισμοί:
UNIQUE : (route_id, item_id): το ίδιο τεκμήριο δεν μπαίνει δύο φορές στην ίδια διαδρομή. 

Σχέσεις: η σχέση routes ↔ items είναι ουσιαστικά πολλά-προς-πολλά και υλοποιείται μέσω του positions. 
Αυτό καλύπτει το «το ίδιο τεκμήριο σε διαφορετικές διαδρομές».
