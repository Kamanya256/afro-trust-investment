import getpass
import requests

BASE_URL = "http://127.0.0.1:5000"
COMMENT_ID = "2da035d4-37bc-4aac-9507-1add6664de33"

print("\nAFRO TRUST INVESTMENTS")
print("COMMENT AUTHORIZATION SECURITY TEST")
print("=" * 55)

print(
    "Use a DIFFERENT supplier account that does not own "
    "the Cement 50kg test product."
)

email = input("Other supplier email: ").strip()
password = getpass.getpass("Password: ")

session = requests.Session()

try:
    login = session.post(
        f"{BASE_URL}/api/auth/login",
        json={"email": email, "password": password},
        timeout=30,
    )

    print("\nLogin status:", login.status_code)

    if login.status_code != 200:
        raise SystemExit("Login failed. Test not completed.")

    token = login.json().get("access_token")

    if not token:
        raise SystemExit("Access token missing.")

    session.headers.update({
        "Authorization": f"Bearer {token}"
    })

    # Read-only ownership check: do not modify the comment.
    response = session.get(
        f"{BASE_URL}/api/marketplace/comments/provider",
        timeout=30,
    )

    print("Provider comments status:", response.status_code)

    if response.status_code != 200:
        raise SystemExit(
            f"Could not retrieve provider comments: {response.status_code}"
        )

    comments = response.json()

    unauthorized_access = any(
        comment.get("id") == COMMENT_ID
        for comment in comments
    )

    if unauthorized_access:
        print("\nSECURITY FAILURE:")
        print("Another supplier can see this supplier's comment.")
        raise SystemExit(1)

    print("\nSUCCESS:")
    print("Other supplier cannot see the test comment.")
    print("Provider comment listing is correctly isolated.")
    print(
        "Note: This does not yet prove that write operations "
        "are protected."
    )

except requests.RequestException as exc:
    print("Connection error:", exc)
    raise SystemExit(1)

finally:
    session.close()
