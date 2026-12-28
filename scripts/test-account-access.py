import json
import getpass
import urllib.request
import urllib.error

BASE = "http://127.0.0.1:5001"


def request(path, token=None, payload=None):

    headers = {"Accept": "application/json"}

    if token:
        headers["Authorization"] = f"Bearer {token}"

    body = None

    if payload is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(payload).encode()

    req = urllib.request.Request(
        BASE + path,
        data=body,
        headers=headers,
        method="POST" if body is not None else "GET"
    )

    try:
        with urllib.request.urlopen(req, timeout=40) as response:
            return response.status, json.loads(response.read())

    except urllib.error.HTTPError as exc:
        return exc.code, {}

    except Exception as exc:
        print("Connection error:", type(exc).__name__)
        return 0, {}


def test_account():

    print("\n===== AFRO TRUST ACCOUNT VERIFICATION =====")

    email = input("Account email: ").strip()
    password = getpass.getpass("Account password: ")

    status, result = request(
        "/api/auth/login",
        payload={
            "email": email,
            "password": password
        }
    )

    del password

    if status != 200:
        print("LOGIN FAILED:", status)
        return

    token = result.get("access_token")

    if not token:
        data = result.get("data") or {}
        token = data.get("access_token")

    if not token:
        session = result.get("session") or {}
        token = session.get("access_token")

    if not token:
        print("Login response did not contain an access token.")
        print("Response fields:", list(result.keys()))
        return

    print("PASS: Authentication successful")

    tests = [
        "/api/auth/me",
        "/api/account/roles",
        "/api/auth/onboarding?kind=broker",
        "/api/auth/onboarding?kind=supplier",
        "/api/auth/onboarding?kind=professional",
        "/api/broker/me",
    ]

    for path in tests:

        status, result = request(path, token)

        print("\nENDPOINT:", path)
        print("HTTP STATUS:", status)

        if status != 200:
            continue

        if path == "/api/account/roles":

            data = result.get("data") or {}

            print("Primary role:", data.get("primary_role"))
            print("Effective roles:", data.get("roles"))

            print("\nACCOUNT CAPABILITIES")

            for name, allowed in (
                data.get("capabilities") or {}
            ).items():
                print(
                    name + ":",
                    "ALLOWED" if allowed else "DENIED"
                )


            broker = data.get("broker") or {}
            supplier = data.get("supplier") or {}
            professional = data.get("service_provider") or {}

            print("Broker registered:", broker.get("registered"))
            print("Broker verification:", broker.get("verification_status"))
            print("Broker publishing:", broker.get("can_publish"))

            print("Provider registered:", data.get("provider_registered"))
            print("Supplier access:", supplier.get("registered"))
            print("Supplier verification:", supplier.get("verification_status"))
            print("Professional access:", professional.get("registered"))

            activities = data.get("approved_activities") or []

            print("Approved activities:", len(activities))

            for activity in activities:
                print("Activity group:", activity.get("activity_group"))

        elif "/onboarding?" in path:

            data = result.get("data") or {}

            print("Registered:", data.get("registered"))
            print("Verification:", data.get("verification_status"))

    del token

    print("\nACCOUNT VERIFICATION COMPLETE")
    print("No database records modified by test requests.")
    print("No credentials saved.")


while True:

    test_account()

    again = input("\nTest another account? [y/N]: ")

    if again.strip().lower() != "y":
        break

