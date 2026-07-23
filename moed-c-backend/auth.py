import os
import jwt
from jwt import ExpiredSignatureError, InvalidTokenError
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv

load_dotenv()

# הגדרת "שומר" שמצפה לקבל אסימון (Token) מסוג Bearer
security = HTTPBearer()


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """
    הפונקציה הזו בודקת את האסימון שהגיע מה-Frontend.
    אם האסימון תקין - היא מחזירה את ה-ID הייחודי של המשתמש.
    אם לא - היא חוסמת את הגישה (שגיאה 401).
    """
    token = credentials.credentials
    jwt_secret = os.environ.get("SUPABASE_JWT_SECRET")

    if not jwt_secret:
        raise HTTPException(status_code=500, detail="JWT Secret is missing in server configuration")

    try:
        # פייתון מנסה לפענח את האסימון בעזרת הסוד של Supabase
        payload = jwt.decode(
            token,
            jwt_secret,
            algorithms=["HS256"],
            audience="authenticated"
        )

        # אם ההצפנה עברה בהצלחה, אנחנו שולפים את ה-ID של המשתמש (נקרא 'sub' ב-JWT)
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")

        return user_id

    # אם תוקף האסימון פג (למשל המשתמש לא התחבר שבוע)
    except ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token has expired, please log in again")
    # אם מישהו ניסה לזייף את האסימון
    except InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authentication token")