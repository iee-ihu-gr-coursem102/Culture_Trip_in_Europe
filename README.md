<div align="center">

<img src="docs/images/hero.webp" alt="Culture Trip in Europe – Μηχανική Λογισμικού για Διαδικτυακές Εφαρμογές, ΠΜΣ Ευφυείς Τεχνολογίες Διαδικτύου, ΔιΠαΕ" width="100%">

# Culture Trip in Europe

**Εξερεύνησε την πολιτιστική κληρονομιά 15 ευρωπαϊκών πρωτευουσών<br>και φτιάξε τις δικές σου πολιτιστικές διαδρομές.**

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-backend-000000?logo=flask&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-database-4479A1?logo=mysql&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-frontend-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-style-1572B6?logo=css3&logoColor=white)
![Europeana](https://img.shields.io/badge/Europeana-API-0A72CC)
![Figma](https://img.shields.io/badge/Figma-design-F24E1E?logo=figma&logoColor=white)
![Status](https://img.shields.io/badge/status-in%20development-orange)

[Figma Design](https://www.figma.com/design/WOVGjUjHPCWKhegWkx5O86/01-%E2%80%93-Homepage?node-id=1-2) ·
[Interactive Prototype](https://www.figma.com/proto/WOVGjUjHPCWKhegWkx5O86/01-%E2%80%93-Homepage?node-id=0-1&p=f&t=DcTOsOIq1HO1Kx1a-0&scaling=min-zoom&content-scaling=fixed&starting-point-node-id=1%3A2&show-proto-sidebar=1) ·
[Wiki](https://github.com/iee-ihu-gr-coursem102/Culture_Trip_in_Europe/wiki) ·
[Πρακτικά συναντήσεων](Sessions/)

</div>

---

## Περιεχόμενα

- [Σχετικά με το project](#σχετικά-με-το-project)
- [Λειτουργίες](#λειτουργίες)
- [Στιγμιότυπα](#στιγμιότυπα)
- [Αρχιτεκτονική](#αρχιτεκτονική)
- [Τεχνολογίες](#τεχνολογίες)
- [Γρήγορη εκκίνηση](#γρήγορη-εκκίνηση)
- [Δομή αποθετηρίου](#δομή-αποθετηρίου)
- [Η ομάδα](#η-ομάδα)
- [Χρονοδιάγραμμα](#χρονοδιάγραμμα)
- [Τεκμηρίωση](#τεκμηρίωση)
- [Πηγές και άδειες](#πηγές-και-άδειες)

## Σχετικά με το project

Το **Culture Trip in Europe** είναι μια web εφαρμογή για όποιον θέλει να γνωρίσει μια ευρωπαϊκή πόλη μέσα από τον πολιτισμό της.
Ο χρήστης επιλέγει μία από 15 ευρωπαϊκές πρωτεύουσες και η εφαρμογή αναζητά στην [Europeana](https://www.europeana.eu/)
έργα τέχνης, ψηφιακές συλλογές και ιστορικές φωτογραφίες που σχετίζονται με την πόλη.
Οι συνδεδεμένοι χρήστες οργανώνουν όσα τους αρέσουν σε **προσωπικές πολιτιστικές διαδρομές**.

Ομαδική εργασία πέντε φοιτητών στο πλαίσιο του μαθήματος **ΜB101 - Μηχανική Λογισμικού για Διαδικτυακές Εφαρμογές**, Χειμερινό Εξάμηνο 2026-27.
Το μάθημα ανήκει στο [ΠΜΣ Ευφυείς Τεχνολογίες Διαδικτύου](https://msc.iee.ihu.gr/) ([MSc in Web Intelligence](https://msc.iee.ihu.gr/en/)), που διοργανώνεται από το Τμήμα Μηχανικών Πληροφορικής και Ηλεκτρονικών Συστημάτων του Διεθνούς Πανεπιστημίου της Ελλάδος (ΔΙΠΑΕ) στη Σίνδο Θεσσαλονίκης.

## Λειτουργίες

| | Επισκέπτης | Συνδεδεμένος χρήστης |
|---|:---:|:---:|
| Επιλογή πόλης από 15 ευρωπαϊκές πρωτεύουσες | ✅ | ✅ |
| Αναζήτηση πολιτιστικών τεκμηρίων της Europeana | ✅ | ✅ |
| Προβολή λεπτομερειών τεκμηρίου (δημιουργός, χρονολογία, πάροχος, χώρα) | ✅ | ✅ |
| Εγγραφή και σύνδεση | ✅ | — |
| Δημιουργία προσωπικών διαδρομών (My Routes) | | ✅ |
| Προσθήκη τεκμηρίων σε διαδρομή | | ✅ |
| Διαχείριση και σειρά στάσεων μιας διαδρομής | | ✅ |

## Στιγμιότυπα

<!-- 📸 Προς το παρόν δείχνουμε τα mockups του Figma. Όταν η εφαρμογή τρέχει, μπορούν να αντικατασταθούν με πραγματικά στιγμιότυπα. -->

| Αρχική σελίδα | Αναζήτηση |
|:---:|:---:|
| <img src="UI_UX/Mockups/homepage_guest_final.png" alt="Αρχική σελίδα" width="400"> | <img src="UI_UX/Mockups/search_v3.png" alt="Αναζήτηση" width="400"> |
| **Λεπτομέρειες τεκμηρίου** | **Διαδρομή** |
| <img src="UI_UX/Mockups/item_details_logged_in.png" alt="Λεπτομέρειες τεκμηρίου" width="400"> | <img src="UI_UX/Mockups/route_details_v2.png" alt="Λεπτομέρειες διαδρομής" width="400"> |

Όλες οι οθόνες, τα διαγράμματα ροής και ο οδηγός σχεδιασμού βρίσκονται στην [τεκμηρίωση UI/UX](UI_UX/uiux.md).

## Αρχιτεκτονική

```mermaid
flowchart LR
    U["Χρήστης<br/>(browser)"] -->|"σελίδες HTML / CSS"| B["Flask backend<br/>Backend/app.py"]
    B -->|"SQL"| D[("MySQL")]
    B -->|"REST API"| E["Europeana API"]
```

- Το **Flask** σερβίρει τις σελίδες του `Frontend/` και είναι το μόνο κομμάτι που μιλά με τη βάση και τη Europeana.
- Η επικοινωνία με τη **Europeana** γίνεται αποκλειστικά από τον διακομιστή, ώστε το κλειδί του API να μη φτάνει ποτέ στον browser.
- Η **βάση δεδομένων** κρατά τους χρήστες, τις διαδρομές τους και τα τεκμήρια που έχουν αποθηκεύσει:

```mermaid
erDiagram
    users ||--o{ routes : "δημιουργεί"
    routes ||--o{ position : "περιέχει"
    items ||--o{ position : "εμφανίζεται σε"
```

Το ίδιο τεκμήριο μπορεί να μπει σε πολλές διαδρομές, αλλά μόνο μία φορά στην καθεμιά.
Λεπτομέρειες στον [σχεδιασμό της βάσης](Database/README.md).

## Τεχνολογίες

| Τομέας | Εργαλεία |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python 3.12, Flask |
| Βάση δεδομένων | MySQL, mysql-connector-python |
| Δεδομένα | Europeana API |
| Σχεδιασμός | Figma, draw.io |
| Συνεργασία | GitHub (Issues), Google Docs, Google Sheets |

## Γρήγορη εκκίνηση

Τα έτοιμα scripts για Windows βρίσκονται στον φάκελο [`Runnables/`](Runnables/).

```powershell
git clone https://github.com/iee-ihu-gr-coursem102/Culture_Trip_in_Europe.git
cd Culture_Trip_in_Europe
```

| Βήμα | Τι κάνει |
|---|---|
| `Runnables\setup.bat` | Ελέγχει ότι υπάρχει Python 3.12 (την εγκαθιστά αν λείπει) και εγκαθιστά τις βιβλιοθήκες. Μία φορά. |
| `Runnables\start.bat` | Ξεκινά τον server και ανοίγει το http://127.0.0.1:5000 |
| `Runnables\close.bat` | Σταματά τον server |

Η αρχική σελίδα λειτουργεί και χωρίς MySQL. Για τη σύνδεση με τη βάση δες το [Backend/README.md](Backend/README.md).

## Δομή αποθετηρίου

<details>
<summary>Δες τους φακέλους</summary>

```text
Culture_Trip_in_Europe/
├── Backend/      Flask server (app.py), βιβλιοθήκες και script εκκίνησης
├── Database/     Σχεδιασμός βάσης και διάγραμμα οντοτήτων-σχέσεων
├── Frontend/     Σελίδες HTML/CSS για επισκέπτες και συνδεδεμένους χρήστες
├── Runnables/    setup.bat, start.bat, close.bat
├── Sessions/     Πρακτικά των συναντήσεων της ομάδας
└── UI_UX/        Mockups, διαγράμματα ροής, UML και οδηγός σχεδιασμού
```

</details>

## Η ομάδα

<!-- 📸 ΦΩΤΟ 2 (προαιρετική) – Φωτογραφία της ομάδας, π.χ. από τη συνάντηση στη Θεσσαλονίκη. Αποθήκευσέ τη ως docs/images/team.jpg και βγάλε το σχόλιο από την επόμενη γραμμή. -->
<!-- <p align="center"><img src="docs/images/team.jpg" alt="Η ομάδα" width="600"></p> -->

| Μέλος | GitHub | LinkedIn | Ρόλος |
|---|---|:---:|---|
| Κιοσέ Νικολέτα | [@nkiose](https://github.com/nkiose) | [![LinkedIn](https://img.shields.io/badge/-LinkedIn-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/nikoleta-kiose) | API & Integration Developer |
| Μηνάς Δημήτριος | [@Dimitrovitsm](https://github.com/Dimitrovitsm) | [![LinkedIn](https://img.shields.io/badge/-LinkedIn-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/dimitrios-minas/) | Backend Developer & GitHub Administrator |
| Νάθενα Καλλιόπη | [@kallnath1](https://github.com/kallnath1) | — | UI/UX Designer |
| Τσίμπλινας Αναστάσιος | [@webartcode](https://github.com/webartcode) | [![LinkedIn](https://img.shields.io/badge/-LinkedIn-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/tasostsimplinas/) | Project Manager / QA & Testing |
| Τσίνταλης Χρήστος | [@ChristosTsintalis](https://github.com/ChristosTsintalis) | — | Database Developer |
<!-- ✏️ Ο ρόλος Frontend Developer (HTML/CSS) χρειάζεται νέο υπεύθυνο μετά τη διακοπή της συμμετοχής ενός μέλους στο μάθημα. -->

## Χρονοδιάγραμμα

| Ημερομηνία | Ορόσημο | |
|---|---|:---:|
| 19/11/2026 | Γνωριμία της ομάδας και πρώτες ιδέες | ✅ |
| 22/11/2026 | Ψηφοφορία και επιλογή θέματος | ✅ |
| 25/11/2026 | Πρώτο προσχέδιο, πακέτα εργασίας και κατανομή | ✅ |
| 02/12/2026 | Οριστικοποίηση ρόλων και οργάνωση στο GitHub | ✅ |
| 13/12/2026 | Ενδιάμεση παράδοση | ✅ |
| 16/01/2027 | Τελική παράδοση | ⏳ |

Τα αναλυτικά πρακτικά κάθε συνάντησης βρίσκονται στον φάκελο [Sessions](Sessions/).

## Τεκμηρίωση

| Έγγραφο | Περιεχόμενο |
|---|---|
| [UI/UX](UI_UX/uiux.md) | Mockups, διαγράμματα ροής, UML, διαδραστικά πρωτότυπα |
| [Οδηγός σχεδιασμού](UI_UX/Style_Guide/README.md) | Χρώματα, γραμματοσειρές, κουμπιά και στοιχεία φορμών |
| [Backend](Backend/README.md) | Εκτέλεση του server και σύνδεση με MySQL |
| [Βάση δεδομένων](Database/README.md) | Πίνακες, πεδία και σχέσεις |
| [Πρακτικά συναντήσεων](Sessions/) | Αποφάσεις και επόμενα βήματα ανά συνάντηση |
| [Wiki](https://github.com/iee-ihu-gr-coursem102/Culture_Trip_in_Europe/wiki) | Αναλυτική παρουσίαση των σχεδιαστικών αποφάσεων |

## Πηγές και άδειες

- Τα πολιτιστικά τεκμήρια προέρχονται από την [Europeana](https://www.europeana.eu/) και τους παρόχους της. Κάθε τεκμήριο έχει τη δική του άδεια χρήσης.
- Οι πηγές των εικόνων του σχεδιασμού αναφέρονται στην ενότητα [Image Credits](UI_UX/uiux.md#7-image-credits) της τεκμηρίωσης UI/UX.

---

<div align="center">
<sub>Culture Trip in Europe · Ομαδική εργασία 2026–2027</sub>
</div>
