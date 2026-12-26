"""Opening the API's own address in a browser lands on the site."""
import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app


def test_the_api_address_leads_to_the_site(client: TestClient) -> None:
    r = client.get("/", follow_redirects=False)
    assert (r.status_code, r.headers["location"]) == (307, settings().site_url)


def test_other_unknown_addresses_are_still_not_found(client: TestClient) -> None:
    assert client.get("/nope", follow_redirects=False).status_code == 404


def test_the_written_description_of_the_api_is_current() -> None:
    """The site's types are made from this file. README.md says how to refresh both."""
    assert json.loads((Path(__file__).parents[1] / "openapi.json").read_text()) == json.loads(json.dumps(app.openapi()))
