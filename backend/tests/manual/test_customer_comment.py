import getpass
import requests

BASE_URL = "http://127.0.0.1:5000"

PRODUCT_ID = "b73c58ed-7830-4bbd-8f27-93ced69301a5"

print("\nAFRO TRUST INVESTMENTS")
print("AUTHENTICATED CUSTOMER COMMENT TEST")
print("=" * 60)

email = input("Customer email: ").strip()
password = getpass.getpass("Customer password: ")

session = requests.Session()

try:
    # STEP 1: Authenticate the customer.
    login_response = session.post(
        f"{BASE_URL}/api/auth/login",
        json={
            "email": email,
            "password": password,
        },
        timeout=30,
    )

    print("\nLogin HTTP status:", login_response.status_code)

    if login_response.status_code != 200:
        print("Login failed. Test stopped.")
        raise SystemExit(1)

    token = login_response.json().get("access_token")

    if not token:
        print("No access token received.")
        raise SystemExit(1)

    session.headers.update({
        "Authorization": f"Bearer {token}",
    })

    # STEP 2: Submit a customer comment.
    payload = {
        "target_type": "product",
        "target_id": PRODUCT_ID,
        "comment_text": (
            "This is a test comment submitted through "
            "the Afro Trust Investments customer account."
        ),
        "is_recommendation": False,
    }

    response = session.post(
        f"{BASE_URL}/api/marketplace/comments",
        json=payload,
        timeout=30,
    )

    print("\nComment submission HTTP status:", response.status_code)

    if response.status_code != 201:
        print("Comment submission failed.")
        try:
            print("Error:", response.json().get("detail", "Unknown error"))
        except ValueError:
            print("Non-JSON error response.")
        raise SystemExit(1)

    result = response.json()

    comments = result.get("data", [])

    if not comments:
        print("No comment record returned.")
        raise SystemExit(1)

    comment = comments[0]

    print("\nSUCCESS: Comment submitted.")
    print("Comment ID:", comment.get("id"))
    print("Status:", comment.get("status"))
    print("Target type:", comment.get("target_type"))
    print("Recommendation:", comment.get("is_recommendation"))

    if comment.get("status") != "pending":
        print("WARNING: Unexpected comment status.")
        raise SystemExit(1)

    # STEP 3: Verify the customer's comment history.
    history_response = session.get(
        f"{BASE_URL}/api/marketplace/comments/mine",
        timeout=30,
    )

    print("\nComment history HTTP status:", history_response.status_code)

    if history_response.status_code == 200:
        history = history_response.json()

        found = any(
            item.get("id") == comment.get("id")
            for item in history
        )

        print("New comment found in customer history:", found)

        if not found:
            raise SystemExit("New comment missing from customer history.")

    else:
        print("Unable to retrieve customer comment history.")
        raise SystemExit(1)

    print("\nCUSTOMER COMMENT TEST COMPLETED SUCCESSFULLY.")

except requests.RequestException as exc:
    print("Connection error:", exc)
    raise SystemExit(1)

finally:
    session.close()
