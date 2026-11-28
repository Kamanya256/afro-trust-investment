import getpass
import requests

BASE_URL = "http://127.0.0.1:5000"

COMMENT_ID = "2da035d4-37bc-4aac-9507-1add6664de33"

print("\nAFRO TRUST INVESTMENTS")
print("SUPPLIER COMMENT APPROVAL TEST")
print("=" * 60)

email = input("Supplier email: ").strip()
password = getpass.getpass("Supplier password: ")

session = requests.Session()

try:
    # Authenticate the supplier.
    response = session.post(
        f"{BASE_URL}/api/auth/login",
        json={
            "email": email,
            "password": password,
        },
        timeout=30,
    )

    print("\nLogin HTTP status:", response.status_code)

    if response.status_code != 200:
        print("Supplier login failed.")
        raise SystemExit(1)

    token = response.json().get("access_token")

    if not token:
        raise SystemExit("No access token received.")

    session.headers.update({
        "Authorization": f"Bearer {token}",
    })

    # Retrieve supplier comments.
    response = session.get(
        f"{BASE_URL}/api/marketplace/comments/provider",
        timeout=30,
    )

    print("Supplier comments HTTP status:", response.status_code)

    if response.status_code != 200:
        print("Error:", response.text[:500])
        raise SystemExit(1)

    comments = response.json()

    comment = next(
        (item for item in comments if item.get("id") == COMMENT_ID),
        None,
    )

    if not comment:
        raise SystemExit(
            "Test comment not found in this supplier's account."
        )

    print("Comment found:", True)
    print("Current status:", comment.get("status"))

    if comment.get("status") != "pending":
        raise SystemExit(
            "Comment is not pending. No approval attempted."
        )

    # Approve the comment.
    response = session.post(
        f"{BASE_URL}/api/marketplace/comments/{COMMENT_ID}/approve",
        timeout=30,
    )

    print("\nApproval HTTP status:", response.status_code)

    if response.status_code != 200:
        print("Error:", response.text[:500])
        raise SystemExit(1)

    approved = response.json()

    print("Updated status:", approved.get("status"))

    assert approved.get("status") == "approved"

    print("\nSUCCESS: Supplier approved the customer comment.")

except requests.RequestException as exc:
    print("Connection error:", exc)
    raise SystemExit(1)

finally:
    session.close()
