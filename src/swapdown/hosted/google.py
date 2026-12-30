"""Signing in with Google: send someone there, and find out who came back.

Google's guide: https://developers.google.com/identity/openid-connect/openid-connect
"""

import base64
import hashlib
from dataclasses import dataclass, field
from urllib.parse import urlencode

import httpx
from pydantic import ValidationError

from swapdown.hosted.schemas import GooglePerson

SIGN_IN_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
PERSON_URL = "https://openidconnect.googleapis.com/v1/userinfo"
CALLBACK_PATH = "/app-api/google/callback"


class GoogleError(Exception):
    """Raised when Google does not say who someone is."""


@dataclass
class GoogleLogin:
    """Our app's registration with Google, and the website it sends people back to."""

    client_id: str
    client_secret: str
    site_url: str
    http: httpx.Client = field(default_factory=lambda: httpx.Client(timeout=10))

    def sign_in_url(self, state: str, verifier: str) -> str:
        """Google's page, told which request this is so that nobody can swap in another."""
        digest = hashlib.sha256(verifier.encode()).digest()
        query = {
            "client_id": self.client_id,
            "redirect_uri": self.site_url + CALLBACK_PATH,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "code_challenge": base64.urlsafe_b64encode(digest).rstrip(b"=").decode(),
            "code_challenge_method": "S256",
            "prompt": "select_account",
        }
        return f"{SIGN_IN_URL}?{urlencode(query)}"

    def who_is(self, code: str, verifier: str) -> GooglePerson:
        """Trade the one-time code Google sent back for the person's name and email."""
        form = {
            "client_id": self.client_id,
            "client_secret": self.client_secret,
            "redirect_uri": self.site_url + CALLBACK_PATH,
            "grant_type": "authorization_code",
            "code": code,
            "code_verifier": verifier,
        }
        try:
            token = self.http.post(TOKEN_URL, data=form).raise_for_status().json()["access_token"]
            headers = {"authorization": f"Bearer {token}"}
            reply = self.http.get(PERSON_URL, headers=headers).raise_for_status()
            person = GooglePerson.model_validate_json(reply.content)
        except (httpx.HTTPError, ValueError, KeyError, ValidationError) as error:
            raise GoogleError("Google did not say who this is.") from error
        if not person.email_verified:
            raise GoogleError("Google has not checked this email.")
        return person
