"""Δοκιμή του UserRepository πάνω στη βάση του XAMPP.

Τρέχει από τον φάκελο του repo με:
    Backend/.venv/Scripts/python.exe Backend/try_users.py
"""

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))

from app import connect_mysql
from repositories.errors import EmailAlreadyExists
from repositories.users import UserRepository

TEST_EMAIL = "test@example.com"

connection = connect_mysql(os.environ["MYSQL_DATABASE"])
user_repo = UserRepository(connection)

# 0. Σβήνουμε τον δοκιμαστικό χρήστη αν έμεινε από προηγούμενη εκτέλεση
with connection.cursor() as cursor:
    cursor.execute("DELETE FROM users WHERE email = %s", (TEST_EMAIL,))
connection.commit()

# 1. Δημιουργία χρήστη
user_id = user_repo.create(TEST_EMAIL, "not-a-real-hash", "Δοκιμαστικός χρήστης")
print(f"1. Νέος χρήστης με user_id = {user_id}")

# 2. Το ίδιο email ξανά (με κεφαλαία): πρέπει να απορριφθεί
try:
    user_repo.create("TEST@example.com", "not-a-real-hash")
    print("2. ΛΑΘΟΣ: η βάση δέχτηκε διπλό email!")
except EmailAlreadyExists:
    print("2. Σωστά: το διπλό email απορρίφθηκε")

# 3. Αναζήτηση με email
user = user_repo.find_by_email(TEST_EMAIL)
print(f"3. Βρέθηκε: {user['email']}, όνομα: {user['display_name']}")

# 4. Καταγραφή σύνδεσης και αναζήτηση με id
user_repo.record_login(user_id)
user = user_repo.find_by_id(user_id)
print(f"4. Τελευταία σύνδεση: {user['last_login_at']}")

# 5. Email που δεν υπάρχει
print(f"5. Ανύπαρκτο email: {user_repo.find_by_email('nobody@example.com')}")

connection.close()

