import os

from dotenv import load_dotenv


load_dotenv()


SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SECRET_KEY = os.getenv("SUPABASE_SECRET_KEY")


if not SUPABASE_URL:
    raise RuntimeError(
        "SUPABASE_URL is missing from the .env file"
    )


if not SUPABASE_SECRET_KEY:
    raise RuntimeError(
        "SUPABASE_SECRET_KEY is missing from the .env file"
    )



# Authentication verification strategy.
#
# remote:
#   Verify access tokens through Supabase Auth.
#
# local:
#   Reserved for locally verified Supabase JWTs.
#   Do not enable until middleware integration and
#   security testing are complete.
#
AUTH_VERIFICATION_MODE = os.getenv(
    "AUTH_VERIFICATION_MODE",
    "remote",
).strip().lower()

if AUTH_VERIFICATION_MODE not in {"remote", "local"}:
    raise RuntimeError(
        "AUTH_VERIFICATION_MODE must be 'remote' or 'local'."
    )


# Public Supabase key used for customer authentication.
# Never substitute the secret/service-role key.
SUPABASE_PUBLISHABLE_KEY = os.getenv(
    "SUPABASE_PUBLISHABLE_KEY",
    "",
)
