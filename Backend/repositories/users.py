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
    