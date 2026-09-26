from supabase import Client, create_client

from app.config.settings import (
    SUPABASE_SECRET_KEY,
    SUPABASE_URL,
)


supabase: Client = create_client(
    SUPABASE_URL,
    SUPABASE_SECRET_KEY
)

