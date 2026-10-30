"""
Local verification of Supabase ES256 access tokens.

This module does not replace the existing authentication
middleware until its behaviour has been tested.
"""

from urllib.parse import urlparse

import jwt
from jwt import PyJWKClient
from jwt.exceptions import PyJWTError

from app.config.settings import SUPABASE_URL


class TokenVerificationError(Exception):
    """Raised when a token cannot be verified."""


def _issuer():
    if not SUPABASE_URL:
        raise RuntimeError("Supabase URL is not configured.")

    parsed = urlparse(SUPABASE_URL)

    if parsed.scheme != "https" or not parsed.hostname:
        raise RuntimeError("Invalid Supabase URL.")

    return SUPABASE_URL.rstrip("/") + "/auth/v1"


ISSUER = _issuer()

JWKS_URL = ISSUER + "/.well-known/jwks.json"

# PyJWKClient caches signing keys and refreshes them
# when necessary.
_jwks_client = PyJWKClient(
    JWKS_URL,
    cache_jwk_set=True,
    lifespan=300,
    timeout=10,
)


def verify_access_token(token: str) -> dict:
    """
    Verify a Supabase access token locally.

    Returns verified JWT claims.

    This does not independently check whether the
    Supabase session has been revoked.
    """

    if not isinstance(token, str) or not token.strip():
        raise TokenVerificationError("Invalid access token.")

    try:
        signing_key = _jwks_client.get_signing_key_from_jwt(
            token
        )

        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256"],
            audience="authenticated",
            issuer=ISSUER,
            options={
                "require": [
                    "exp",
                    "iat",
                    "iss",
                    "aud",
                    "sub",
                    "session_id",
                ],
            },
        )

        if claims.get("role") != "authenticated":
            raise TokenVerificationError(
                "Invalid token role."
            )

        return claims

    except TokenVerificationError:
        raise

    except (PyJWTError, ValueError, TypeError) as exc:
        raise TokenVerificationError(
            "Invalid or expired access token."
        ) from exc



from dataclasses import dataclass, field
from uuid import UUID


@dataclass(frozen=True)
class AuthenticatedUser:
    """
    User representation compatible with existing
    Afro Trust authentication dependencies.
    """

    id: UUID
    email: str | None = None
    claims: dict = field(default_factory=dict, repr=False)


def user_from_claims(claims: dict) -> AuthenticatedUser:
    """
    Convert verified JWT claims into a user object.

    Only call this with claims returned by
    verify_access_token().
    """

    try:
        user_id = UUID(str(claims["sub"]))
    except (KeyError, ValueError, TypeError) as exc:
        raise TokenVerificationError(
            "Invalid user identifier."
        ) from exc

    email = claims.get("email")

    if email is not None and not isinstance(email, str):
        raise TokenVerificationError(
            "Invalid email claim."
        )

    return AuthenticatedUser(
        id=user_id,
        email=email,
        claims=claims,
    )


def authenticate_access_token(token: str) -> AuthenticatedUser:
    """
    Verify a Supabase access token and return a
    compatible authenticated user object.
    """

    claims = verify_access_token(token)

    return user_from_claims(claims)
