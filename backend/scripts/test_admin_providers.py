import getpass
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:5000"

PROVIDER_ID = "8f96e30e-320f-4aec-9c01-ad91ca7eef4e"


def api_request(path, token=None, payload=None):
    headers = {
        "Content-Type": "application/json",
    }

    if token:
        headers["Authorization"] = f"Bearer {token}"

    data = None

    if payload is not None:
        data = json.dumps(payload).encode("utf-8")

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
print("ADMINISTRATOR PROVIDER API TEST\n")

email = input("Super admin email: ").strip()
password = getpass.getpass("Super admin password: ")

status, login = api_request(
    "/api/auth/login",
    payload={
        "email": email,
        "password": password,
    },
)

password = None

if status != 200 or not login.get("access_token"):
    print("FAIL: Administrator login unsuccessful.")
    print("HTTP status:", status)
    raise SystemExit(1)

token = login["access_token"]

role = login.get("user", {}).get("role")

print("\nLogin successful.")
print("Authenticated role:", role)

if role not in {"admin", "super_admin"}:
    print("FAIL: Account is not an administrator.")
    raise SystemExit(1)


tests = [
    (
        "List providers",
        "/api/admin/providers",
    ),
    (
        "Provider details",
        f"/api/admin/providers/{PROVIDER_ID}",
    ),
    (
        "Provider moderation history",
        f"/api/admin/providers/{PROVIDER_ID}/history",
    ),
]

print("\n===== ADMIN API TEST RESULTS =====")

for name, path in tests:
    status, result = api_request(path, token=token)

    if status == 200:
        print(f"PASS | {name} | HTTP {status}")

        if name == "Provider details":
            provider = result.get("data", {}).get("provider", {})

            print(
                "     Provider:",
                provider.get("display_name"),
            )

            print(
                "     Status:",
                provider.get("verification_status"),
            )

    else:
        print(f"FAIL | {name} | HTTP {status}")
        print("     Error:", result.get("detail", "Unknown error"))

print("\nTesting completed.")
