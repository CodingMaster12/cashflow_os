"""Opening the API's own address in a browser lands on the site."""
from fastapi.testclient import TestClient

from app.core.config import settings


def test_the_api_address_leads_to_the_site(client: TestClient) -> None:
    r = client.get("/", follow_redirects=False)
    assert (r.status_code, r.headers["location"]) == (307, settings().site_url)


def test_other_unknown_addresses_are_still_not_found(client: TestClient) -> None:
    assert client.get("/nope", follow_redirects=False).status_code == 404
