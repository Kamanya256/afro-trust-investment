import getpass
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:5000"

PROVIDER_ID = "8f96e30e-320f-4aec-9c01-ad91ca7eef4e"


def request_api(path, token=None, payload=None):
    headers = {"Content-Type": "application/json"}

    if token:
        headers["Authorization"] = f"Bearer {token}"

    data = json.dumps(payload).encode() if payload is not None else None

    request = urllib.request.Request(
        BASE_URL + path,
        data=data,
        headers=headers,
        method="POST" if payload is not None else "GET",
    )

    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, json.load(response)

    except urllib.error.HTTPError as exc:
        try:
            error = json.load(exc)
        except Exception:
            error = {"detail": "Request failed"}

        return exc.code, error


print("\nAFRO TRUST INVESTMENTS")
print("PROVIDER MODERATION TEST\n")

email = input("Super admin email: ").strip()
password = getpass.getpass("Super admin password: ")

status, login = request_api(
    "/api/auth/login",
    payload={"email": email, "password": password},
)

password = None

if status != 200 or not login.get("access_token"):
    print("FAIL: Login unsuccessful.")
    raise SystemExit(1)

if login.get("user", {}).get("role") != "super_admin":
    print("FAIL: Super administrator required for this test.")
    raise SystemExit(1)

token = login["access_token"]

provider_path = f"/api/admin/providers/{PROVIDER_ID}"

status, details = request_api(provider_path, token=token)

if status != 200:
    print("FAIL: Unable to retrieve test provider.")
    raise SystemExit(1)

provider = details["data"]["provider"]

print("Provider:", provider.get("display_name"))
print("Current status:", provider.get("verification_status"))

if provider.get("verification_status") != "under_review":
    print("STOP: Provider is no longer pending.")
    raise SystemExit(1)

confirmation = input(
    "\nVERIFY this TEST provider? Type YES: "
).strip().upper()

if confirmation != "YES":
    print("Cancelled. No changes made.")
    raise SystemExit(0)

status, result = request_api(
    f"{provider_path}/review",
    token=token,
    payload={
        "status": "verified",
        "reason": "Test provider verification following administrator review",
    },
)

print("\nReview HTTP status:", status)
print("Review successful:", result.get("success", False))

if status != 200:
    print("Error:", result.get("detail", "Unknown error"))
    raise SystemExit(1)

status, updated = request_api(provider_path, token=token)

if status == 200:
    print(
        "Updated provider status:",
        updated["data"]["provider"].get("verification_status"),
    )

status, history = request_api(
    f"{provider_path}/history",
    token=token,
)

if status == 200:
    reviews = history.get("data", {}).get("provider_reviews", [])

    print("Provider audit records:", len(reviews))

    if reviews:
        latest = reviews[0]

        print("Latest action:", latest.get("action"))
        print("Previous status:", latest.get("previous_status"))
        print("New status:", latest.get("new_status"))

print("\nProvider moderation test completed.")
