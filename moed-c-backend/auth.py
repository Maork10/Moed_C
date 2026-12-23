import logging
import os

import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

load_dotenv()
logger = logging.getLogger(__name__)

JWKS_URL = os.getenv("JWKS_URL")
if not JWKS_URL:
    raise ValueError("JWKS_URL environment variable is not set")

JWKS_SUFFIX = "/.well-known/jwks.json"
# Supabase signs its tokens with the auth URL as issuer: the JWKS URL without its suffix.
ISSUER = JWKS_URL.removesuffix(JWKS_SUFFIX) if JWKS_URL.endswith(JWKS_SUFFIX) else None

# A token signed with a new key makes the client fetch the keys again before the hour ends.
jwks_client = PyJWKClient(JWKS_URL, lifespan=3600)
bearer = HTTPBearer(auto_error=False)


def get_user_id(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> str:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Missing token")
    try:
        key = jwks_client.get_signing_key_from_jwt(credentials.credentials).key
        payload = jwt.decode(
            credentials.credentials,
            key,
            algorithms=["ES256"],
            audience="authenticated",
            issuer=ISSUER,
            options={"require": ["exp", "sub"]},
        )
    except jwt.PyJWKClientConnectionError:
        logger.exception("Could not reach the JWKS endpoint")
        raise HTTPException(status_code=503, detail="Sign-in service unavailable")
    except (jwt.InvalidTokenError, jwt.PyJWKClientError):
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["sub"]
