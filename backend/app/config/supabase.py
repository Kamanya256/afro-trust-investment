from supabase import Client, create_client

from app.config.settings import (
    SUPABASE_SECRET_KEY,
    SUPABASE_URL,
)


def create_supabase_client() -> Client:
    """
    Create an independent Supabase client.

    User authentication operations should use their own client so they
    do not change the session state of the shared backend client.
    """
    return create_client(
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

    return create_client(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY,
    )
