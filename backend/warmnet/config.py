import os

WORKSPACE = "WS#demo"
TABLE = os.getenv("TABLE_NAME", "")
BUCKET = os.getenv("SNAPSHOT_BUCKET", "")
ISSUER = os.getenv("COGNITO_ISSUER", "")
CLIENT_ID = os.getenv("COGNITO_CLIENT_ID", "")
MAX_ITEMS = 500
