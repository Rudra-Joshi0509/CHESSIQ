import re
from fastapi import Header, HTTPException, status

_TOKEN_RE = re.compile(r"^[a-zA-Z0-9_-]{8,128}$")


def get_client_token(
    x_client_token: str | None = Header(default=None, alias="X-Client-Token"),
) -> str:
    """Extract and validate the anonymous client token used to scope saved games."""
    if not x_client_token:
        return "public-session"
    token = x_client_token.strip()
    if not _TOKEN_RE.match(token):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid X-Client-Token format.",
        )
    return token
