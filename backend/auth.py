import base64
import hashlib
import hmac
import json
import os
import secrets
import smtplib
import ssl
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database import get_db

router = APIRouter(prefix="/api/auth", tags=["auth"])
PASSWORD_ITERATIONS = 600_000
TOKEN_LIFETIME = timedelta(hours=1)
OTP_LIFETIME = timedelta(minutes=1)
OTP_RESEND_DELAY = timedelta(seconds=60)
MAX_OTP_ATTEMPTS = 5


class RegisterRequest(BaseModel):
    nom_complet: str = Field(min_length=1, max_length=100)
    email: EmailStr = Field(max_length=150)
    mot_de_passe: str = Field(min_length=8, max_length=128)

    @field_validator("nom_complet")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Le nom complet ne peut pas être vide.")
        return value


class VerifyEmailRequest(BaseModel):
    email: EmailStr = Field(max_length=150)
    code: str = Field(pattern=r"^\d{6}$")


class LoginRequest(BaseModel):
    email: EmailStr = Field(max_length=150)
    mot_de_passe: str = Field(min_length=1, max_length=128)


class ProfileUpdateRequest(BaseModel):
    nom_complet: str = Field(min_length=1, max_length=100)

    @field_validator("nom_complet")
    @classmethod
    def normalize_profile_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Le nom complet ne peut pas être vide.")
        return value


class PasswordChangeRequest(BaseModel):
    mot_de_passe_actuel: str = Field(min_length=1, max_length=128)
    nouveau_mot_de_passe: str = Field(min_length=8, max_length=128)


def _email(value: str) -> str:
    return value.strip().lower()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _auth_secret() -> bytes:
    value = os.getenv("AUTH_TOKEN_SECRET", "")
    if len(value.encode("utf-8")) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AUTH_TOKEN_SECRET doit contenir au moins 32 octets.",
        )
    return value.encode("utf-8")


def _hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    password_hash = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return f"pbkdf2_sha256${PASSWORD_ITERATIONS}${salt.hex()}${password_hash.hex()}"


def _verify_password(password: str, stored_hash: str | None) -> bool:
    if stored_hash is None:
        hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes(16), PASSWORD_ITERATIONS
        )
        return False

    try:
        algorithm, iterations, salt_hex, hash_hex = stored_hash.split("$")
        salt = bytes.fromhex(salt_hex)
        expected_hash = bytes.fromhex(hash_hex)
    except (ValueError, TypeError):
        return False

    if (
        algorithm != "pbkdf2_sha256"
        or iterations != str(PASSWORD_ITERATIONS)
        or len(salt) != 16
        or len(expected_hash) != 32
    ):
        return False

    actual_hash = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return hmac.compare_digest(actual_hash, expected_hash)


def _otp_hash(email: str, code: str) -> str:
    return hmac.new(
        _auth_secret(), f"{email}:{code}".encode("utf-8"), hashlib.sha256
    ).hexdigest()


def _send_verification_email(email: str, code: str) -> None:
    host = os.getenv("SMTP_HOST")
    sender = os.getenv("SMTP_FROM")
    username = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")
    use_ssl = os.getenv("SMTP_USE_SSL", "false").strip().lower() == "true"

    try:
        port = int(os.getenv("SMTP_PORT", "587"))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="La configuration SMTP_PORT est invalide.",
        ) from exc

    if not all((host, sender, username, password)):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="La configuration SMTP est incomplète dans backend/.env.",
        )

    message = EmailMessage()
    message["Subject"] = "Code de vérification de votre adresse e-mail"
    message["From"] = sender
    message["To"] = email
    message.set_content(
        f"Votre code de vérification est : {code}\n"
        "Il expire dans une minute. Si vous n'êtes pas à l'origine de cette "
        "demande, ignorez ce message."
    )

    try:
        if use_ssl:
            with smtplib.SMTP_SSL(
                host, port, timeout=10, context=ssl.create_default_context()
            ) as smtp:
                smtp.login(username, password)
                smtp.send_message(message)
        else:
            with smtplib.SMTP(host, port, timeout=10) as smtp:
                smtp.starttls(context=ssl.create_default_context())
                smtp.login(username, password)
                smtp.send_message(message)
    except (OSError, smtplib.SMTPException) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Impossible d'envoyer le code de vérification.",
        ) from exc


def _create_access_token(user_id: int) -> str:
    now = int(datetime.now(timezone.utc).timestamp())
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + int(TOKEN_LIFETIME.total_seconds()),
    }

    def encode(data: dict[str, object]) -> str:
        raw = json.dumps(data, separators=(",", ":"), sort_keys=True).encode("utf-8")
        return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")

    signing_input = f"{encode(header)}.{encode(payload)}"
    signature = hmac.new(
        _auth_secret(), signing_input.encode("ascii"), hashlib.sha256
    ).digest()
    encoded_signature = base64.urlsafe_b64encode(signature).rstrip(b"=").decode("ascii")
    return f"{signing_input}.{encoded_signature}"


def _decode_access_token(token: str) -> int:
    secret = _auth_secret()
    try:
        encoded_header, encoded_payload, encoded_signature = token.split(".")
        signing_input = f"{encoded_header}.{encoded_payload}"
        expected_signature = hmac.new(
            secret, signing_input.encode("ascii"), hashlib.sha256
        ).digest()
        signature = base64.urlsafe_b64decode(
            encoded_signature + "=" * (-len(encoded_signature) % 4)
        )
        if not hmac.compare_digest(signature, expected_signature):
            raise ValueError("Invalid signature")

        header_bytes = base64.urlsafe_b64decode(
            encoded_header + "=" * (-len(encoded_header) % 4)
        )
        header = json.loads(header_bytes)
        if not isinstance(header, dict) or header.get("alg") != "HS256":
            raise ValueError("Invalid token algorithm")

        payload_bytes = base64.urlsafe_b64decode(
            encoded_payload + "=" * (-len(encoded_payload) % 4)
        )
        payload = json.loads(payload_bytes)
        if (
            not isinstance(payload, dict)
            or not isinstance(payload.get("sub"), str)
            or not payload["sub"].isdigit()
            or isinstance(payload.get("exp"), bool)
            or not isinstance(payload.get("exp"), int)
            or payload["exp"] <= int(datetime.now(timezone.utc).timestamp())
        ):
            raise ValueError("Invalid or expired token")
        return int(payload["sub"])
    except (
        UnicodeDecodeError,
        json.JSONDecodeError,
        TypeError,
        ValueError,
    ) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Jeton invalide ou expiré.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentification requise.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = _decode_access_token(authorization[7:])
    user = db.execute(
        text(
            "SELECT id_utilisateur, nom_complet, email, date_inscription "
            "FROM utilisateur WHERE id_utilisateur = :user_id"
        ),
        {"user_id": user_id},
    ).mappings().first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Utilisateur introuvable.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return dict(user)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    secret = _auth_secret()
    email = _email(str(payload.email))
    existing_user = db.execute(
        text("SELECT id_utilisateur FROM utilisateur WHERE email = :email"),
        {"email": email},
    ).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cette adresse e-mail est déjà inscrite.",
        )

    now = _utcnow()
    pending = db.execute(
        text(
            "SELECT last_sent_at FROM email_verification "
            "WHERE email = :email"
        ),
        {"email": email},
    ).mappings().first()
    if pending and pending["last_sent_at"] > now - OTP_RESEND_DELAY:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Attendez une minute avant de demander un nouveau code.",
        )

    code = f"{secrets.randbelow(1_000_000):06d}"
    password_hash = _hash_password(payload.mot_de_passe)
    _send_verification_email(email, code)
    now = _utcnow()
    db.execute(
        text(
            "INSERT INTO email_verification "
            "(email, nom_complet, mot_de_passe_hash, code_hash, expires_at, "
            "last_sent_at, attempts) "
            "VALUES (:email, :nom_complet, :password_hash, :code_hash, "
            ":expires_at, :last_sent_at, 0) "
            "ON DUPLICATE KEY UPDATE nom_complet = VALUES(nom_complet), "
            "mot_de_passe_hash = VALUES(mot_de_passe_hash), "
            "code_hash = VALUES(code_hash), expires_at = VALUES(expires_at), "
            "last_sent_at = VALUES(last_sent_at), attempts = 0"
        ),
        {
            "email": email,
            "nom_complet": payload.nom_complet.strip(),
            "password_hash": password_hash,
            "code_hash": hmac.new(
                secret, f"{email}:{code}".encode("utf-8"), hashlib.sha256
            ).hexdigest(),
            "expires_at": now + OTP_LIFETIME,
            "last_sent_at": now,
        },
    )
    db.commit()
    return {"message": "Code envoyé. Il expire dans une minute."}


@router.post("/verify-email")
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    email = _email(str(payload.email))
    pending = db.execute(
        text(
            "SELECT nom_complet, mot_de_passe_hash, code_hash, expires_at, attempts "
            "FROM email_verification WHERE email = :email"
        ),
        {"email": email},
    ).mappings().first()
    if pending is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Code invalide ou expiré. Demandez un nouveau code.",
        )

    if pending["expires_at"] <= _utcnow() or pending["attempts"] >= MAX_OTP_ATTEMPTS:
        db.execute(
            text("DELETE FROM email_verification WHERE email = :email"),
            {"email": email},
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Code invalide ou expiré. Demandez un nouveau code.",
        )

    if not hmac.compare_digest(pending["code_hash"], _otp_hash(email, payload.code)):
        attempts = pending["attempts"] + 1
        if attempts >= MAX_OTP_ATTEMPTS:
            db.execute(
                text("DELETE FROM email_verification WHERE email = :email"),
                {"email": email},
            )
        else:
            db.execute(
                text(
                    "UPDATE email_verification SET attempts = :attempts "
                    "WHERE email = :email"
                ),
                {"attempts": attempts, "email": email},
            )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Code invalide ou expiré. Demandez un nouveau code.",
        )

    try:
        db.execute(
            text(
                "INSERT INTO utilisateur "
                "(nom_complet, email, mot_de_passe_hash, email_verifie) "
                "VALUES (:nom_complet, :email, :password_hash, 1)"
            ),
            {
                "nom_complet": pending["nom_complet"],
                "email": email,
                "password_hash": pending["mot_de_passe_hash"],
            },
        )
        db.execute(
            text("DELETE FROM email_verification WHERE email = :email"),
            {"email": email},
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cette adresse e-mail est déjà inscrite.",
        ) from exc

    return {
        "message": "Adresse e-mail vérifiée. Votre compte est créé.",
    }


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = _email(str(payload.email))
    user = db.execute(
        text(
            "SELECT id_utilisateur, nom_complet, email, mot_de_passe_hash, "
            "email_verifie "
            "FROM utilisateur WHERE email = :email"
        ),
        {"email": email},
    ).mappings().first()

    stored_hash = user["mot_de_passe_hash"] if user else None
    if not _verify_password(payload.mot_de_passe, stored_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Adresse e-mail ou mot de passe incorrect.",
        )
    if not user["email_verifie"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cette adresse e-mail n'est pas vérifiée.",
        )

    return {
        "access_token": _create_access_token(user["id_utilisateur"]),
        "token_type": "bearer",
        "utilisateur": {
            "id_utilisateur": user["id_utilisateur"],
            "nom_complet": user["nom_complet"],
            "email": user["email"],
        },
    }


@router.get("/me")
def read_current_user(user: dict[str, object] = Depends(get_current_user)):
    """Return the authenticated user's actual profile fields."""
    return user


@router.patch("/me")
def update_current_user(
    payload: ProfileUpdateRequest,
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.execute(
        text("UPDATE utilisateur SET nom_complet = :name WHERE id_utilisateur = :user_id"),
        {"name": payload.nom_complet, "user_id": user["id_utilisateur"]},
    )
    db.commit()
    return {**user, "nom_complet": payload.nom_complet}


@router.put("/me/password")
def update_current_password(
    payload: PasswordChangeRequest,
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    password_row = db.execute(
        text("SELECT mot_de_passe_hash FROM utilisateur WHERE id_utilisateur = :user_id"),
        {"user_id": user["id_utilisateur"]},
    ).mappings().first()
    if password_row is None or not _verify_password(payload.mot_de_passe_actuel, password_row["mot_de_passe_hash"]):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Le mot de passe actuel est incorrect.")
    db.execute(
        text("UPDATE utilisateur SET mot_de_passe_hash = :password_hash WHERE id_utilisateur = :user_id"),
        {"password_hash": _hash_password(payload.nouveau_mot_de_passe), "user_id": user["id_utilisateur"]},
    )
    db.commit()
    return {"message": "Mot de passe mis à jour."}
