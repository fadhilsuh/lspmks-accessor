"""Password hashing, password policy and bearer-token helpers."""

import hashlib
import re
import secrets

import anyio
import anyio.to_thread
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

# Argon2id with library defaults (m=64 MiB, t=3, p=4; above the OWASP minimum).
_hasher = PasswordHasher()
# Each hash holds 64 MiB: cap concurrent hashes so a login burst cannot exhaust memory.
_HASH_LIMITER = anyio.CapacityLimiter(4)

MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_LENGTH = 128


def _verify(password: str, password_hash: str) -> bool:
    if not password_hash:
        return False
    try:
        return _hasher.verify(password_hash, password)
    except VerifyMismatchError, VerificationError, InvalidHashError:
        return False


async def hash_password(password: str) -> str:
    """Argon2id hash, computed in a worker thread so the event loop keeps serving."""
    return await anyio.to_thread.run_sync(_hasher.hash, password, limiter=_HASH_LIMITER)


async def verify_password(password: str, password_hash: str) -> bool:
    """Constant-time check; False (never an exception) for any mismatch or malformed hash."""
    return await anyio.to_thread.run_sync(_verify, password, password_hash, limiter=_HASH_LIMITER)


def needs_rehash(password_hash: str) -> bool:
    """True when a stored hash should be upgraded to the current parameters."""
    try:
        return _hasher.check_needs_rehash(password_hash)
    except InvalidHashError, ValueError:
        return True


def password_policy_error(password: str) -> str | None:
    """A user-facing reason when ``password`` is too weak, else None."""
    if len(password) < MIN_PASSWORD_LENGTH:
        return f"Kata sandi minimal {MIN_PASSWORD_LENGTH} karakter."
    if len(password) > MAX_PASSWORD_LENGTH:
        return f"Kata sandi maksimal {MAX_PASSWORD_LENGTH} karakter."
    if not re.search(r"[A-Za-z]", password):
        return "Kata sandi harus mengandung minimal satu huruf."
    if not re.search(r"\d", password):
        return "Kata sandi harus mengandung minimal satu angka."
    return None


def new_token() -> str:
    """A random bearer token (session, invite, password reset). Store only ``hash_token`` of it."""
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """SHA-256 hex of a bearer token: a leaked table holds nothing a request can use."""
    return hashlib.sha256(token.encode()).hexdigest()
