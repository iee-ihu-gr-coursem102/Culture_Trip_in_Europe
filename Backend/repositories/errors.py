"""Τα σφάλματα του data access layer.

Μετατρέπουν τα σφάλματα της MySQL (π.χ. 1062) σε κατανοητά ονόματα,
ώστε το υπόλοιπο backend να μη χρειάζεται να ξέρει κωδικούς της βάσης.
"""

DUPLICATE_ENTRY = 1062  # κωδικός MySQL: διπλή τιμή σε UNIQUE


class RepositoryError(Exception):
    """Βασικό σφάλμα όλων των repositories."""


class NotFound(RepositoryError):
    """Η εγγραφή που ζητήθηκε δεν υπάρχει."""


class EmailAlreadyExists(RepositoryError):
    """Υπάρχει ήδη χρήστης με αυτό το email."""
    