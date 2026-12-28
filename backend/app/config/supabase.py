from supabase import Client, create_client

from app.config.settings import (
    SUPABASE_SECRET_KEY,
    SUPABASE_URL,
)


# AFRO TRUST PHASE 061I
import httpx as _afro_httpx
from supabase import ClientOptions as _AfroClientOptions

def _afro_create_client(url, key):
    transport_client = _afro_httpx.Client(
        http1=True,
        http2=False,
        timeout=_afro_httpx.Timeout(
            connect=10.0,
            read=20.0,
            write=20.0,
            pool=10.0,
        ),
        limits=_afro_httpx.Limits(
            max_connections=30,
            max_keepalive_connections=10,
            keepalive_expiry=15.0,
        ),
        follow_redirects=True,
    )

    options = _AfroClientOptions(
        httpx_client=transport_client,
        postgrest_client_timeout=20,
    )

    return create_client(url, key, options=options)




def create_supabase_client() -> Client:
    """
    Create an independent Supabase client.

    User authentication operations should use their own client so they
    do not change the session state of the shared backend client.
    """
    return _afro_create_client(
        SUPABASE_URL,
        SUPABASE_SECRET_KEY,
    )


# Shared server-side client.
#
# Use for normal database, storage and administrative operations.
# Do not use sign_in_with_password() on this shared client.
supabase: Client = create_supabase_client()

def create_public_supabase_client() -> Client:
    """
    Create a non-privileged Supabase client for public
    authentication operations such as customer sign-up.
    """
    from app.config.settings import SUPABASE_PUBLISHABLE_KEY

    if not SUPABASE_PUBLISHABLE_KEY:
        raise RuntimeError(
            "SUPABASE_PUBLISHABLE_KEY is not configured."
        )

    return _afro_create_client(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY,
    )
