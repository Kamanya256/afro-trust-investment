import getpass
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:5000"
PROVIDER_ID = "8f96e30e-320f-4aec-9c01-ad91ca7eef4e"


def api_request(path, token=None, payload=None):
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
            return exc.code, json.load(exc)
        except Exception:
            return exc.code, {"detail": "Request failed"}


print("\nAFRO TRUST INVESTMENTS")
print("PROVIDER ACTIVITY INSPECTION\n")

email = input("Super admin email: ").strip()
password = getpass.getpass("Super admin password: ")

status, login = api_request(
    "/api/auth/login",
    payload={"email": email, "password": password},
)

password = None

if status != 200 or not login.get("access_token"):
    print("FAIL: Login unsuccessful.")
    raise SystemExit(1)

if login.get("user", {}).get("role") != "super_admin":
    print("FAIL: Super administrator required.")
    raise SystemExit(1)

token = login["access_token"]

status, result = api_request(
    f"/api/admin/providers/{PROVIDER_ID}",
    token=token,
)

if status != 200:
    print("FAIL: Could not retrieve provider.")
    print("HTTP status:", status)
    print("Error:", result.get("detail", "Unknown error"))
    raise SystemExit(1)

data = result.get("data", {})
provider = data.get("provider", {})

print("Provider:", provider.get("display_name"))
print("Verification status:", provider.get("verification_status"))

activities = data.get("activities", [])

print("\nREGISTERED ACTIVITIES")
print("-" * 65)

if not activities:
    print("No activities found in the expected response field.")
    print("Available data fields:", list(data.keys()))
else:
    for index, activity in enumerate(activities, start=1):
        print(f"\nActivity {index}")
        print("ID:", activity.get("id"))
        print("Available fields:", list(activity.keys()))
        print(
            "Name:",
            activity.get("name")
            or activity.get("activity_name")
            or activity.get("category_name")
            or activity.get("activity_code")
        )
        print(
            "Status:",
            activity.get("approval_status")
            or activity.get("verification_status")
            or activity.get("status")
        )

print("\nInspection completed. No database changes made.")
