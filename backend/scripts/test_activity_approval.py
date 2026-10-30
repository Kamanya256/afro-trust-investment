import getpass
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:5000"

PROVIDER_ID = "8f96e30e-320f-4aec-9c01-ad91ca7eef4e"
ACTIVITY_ID = "de34fa26-fbd1-4a2d-a69f-ad8afbf70c9e"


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
print("PROVIDER ACTIVITY APPROVAL TEST\n")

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

provider_path = f"/api/admin/providers/{PROVIDER_ID}"

status, details = api_request(provider_path, token=token)

if status != 200:
    print("FAIL: Provider details unavailable.")
    raise SystemExit(1)

data = details.get("data", {})
provider = data.get("provider", {})
activities = data.get("activities", [])

print("Provider:", provider.get("display_name"))
print("Provider status:", provider.get("verification_status"))

if provider.get("verification_status") != "verified":
    print("STOP: Provider is not verified.")
    raise SystemExit(1)

target = next(
    (activity for activity in activities if activity.get("id") == ACTIVITY_ID),
    None,
)

if target is None:
    print("STOP: Target activity not found.")
    raise SystemExit(1)

print("Selected activity:", target.get("category_name"))
print("Current activity status:", target.get("status"))

if target.get("status") != "pending":
    print("STOP: Activity is no longer pending.")
    raise SystemExit(1)

confirmation = input(
    "\nApprove this TEST activity? Type YES: "
).strip().upper()

if confirmation != "YES":
    print("Cancelled. No changes made.")
    raise SystemExit(0)

status, result = api_request(
    f"{provider_path}/activities/{ACTIVITY_ID}/review",
    token=token,
    payload={
        "status": "approved",
        "reason": "Initial activity approval test",
    },
)

print("\nApproval HTTP status:", status)
print("Approval successful:", result.get("success", False))

if status != 200 or not result.get("success"):
    print("Error:", result.get("detail", "Approval unsuccessful"))
    raise SystemExit(1)

status, updated = api_request(provider_path, token=token)

if status != 200:
    print("FAIL: Could not verify updated activities.")
    raise SystemExit(1)

updated_activities = updated.get("data", {}).get("activities", [])

print("\nUPDATED ACTIVITY STATUSES")

for activity in updated_activities:
    print(
        activity.get("category_name"),
        "->",
        activity.get("status"),
    )

approved_target = next(
    (activity for activity in updated_activities if activity.get("id") == ACTIVITY_ID),
    None,
)

other_activities = [
    activity
    for activity in updated_activities
    if activity.get("id") != ACTIVITY_ID
]

if (
    approved_target
    and approved_target.get("status") == "approved"
    and len(other_activities) == 5
    and all(activity.get("status") == "pending" for activity in other_activities)
):
    print("\nPASS: Selected activity approved.")
    print("PASS: Remaining five activities are pending.")
else:
    print("\nFAIL: Unexpected activity statuses.")

status, history = api_request(
    f"{provider_path}/history",
    token=token,
)

if status == 200:
    records = history.get("data", {}).get("activity_reviews", [])

    matching_records = [
        record
        for record in records
        if record.get("activity_id") == ACTIVITY_ID
    ]

    print("Activity audit records:", len(matching_records))

    if matching_records:
        print("PASS: Activity review recorded in audit history.")
    else:
        print("FAIL: No matching activity audit record found.")
else:
    print("FAIL: Could not retrieve activity audit history.")

print("\nActivity approval test completed.")
