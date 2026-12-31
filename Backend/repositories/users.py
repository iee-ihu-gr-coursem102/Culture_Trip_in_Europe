"""UserRepository: όλες οι εντολές SQL για τον πίνακα users."""

from mysql.connector import errors as mysql_errors

from .errors import DUPLICATE_ENTRY, EmailAlreadyExists


class UserRepository:
    """Δημιουργία και αναζήτηση χρηστών."""

    def __init__(self, connection):
        self._connection = connection

    def create(self, email, password_hash, display_name=None):
        """Δημιουργεί νέο χρήστη και επιστρέφει το user_id του."""
        try:
            with self._connection.cursor() as cursor:
                cursor.execute(
                    "INSERT INTO users (email, password_hash, display_name) "
                    "VALUES (%s, %s, %s)",
                    (email, password_hash, display_name),
                )
                user_id = cursor.lastrowid
            self._connection.commit()
        except mysql_errors.IntegrityError as error:
            self._connection.rollback()
            if error.errno == DUPLICATE_ENTRY:
                raise EmailAlreadyExists(email) from error
            raise
        return user_id
    
    def find_by_email(self, email):
        """Επιστρέφει τον χρήστη ως dict, ή None αν δεν υπάρχει."""
        with self._connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                "SELECT user_id, email, password_hash, display_name, "
                "created_at, last_login_at FROM users WHERE email = %s",
                (email,),
            )
            return cursor.fetchone()

    def find_by_id(self, user_id):
        """Επιστρέφει τον χρήστη ως dict, ή None αν δεν υπάρχει."""
        with self._connection.cursor(dictionary=True) as cursor:
            cursor.execute(
                "SELECT user_id, email, display_name, created_at, last_login_at "
                "FROM users WHERE user_id = %s",
                (user_id,),
            )
            return cursor.fetchone()

    def record_login(self, user_id):
        """Σημειώνει την ώρα της τελευταίας σύνδεσης."""
        with self._connection.cursor() as cursor:
            cursor.execute(
                "UPDATE users SET last_login_at = NOW() WHERE user_id = %s",
                (user_id,),
            )
        self._connection.commit()

