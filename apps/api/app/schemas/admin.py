from pydantic import BaseModel, EmailStr, Field


class AdminBootstrapRequest(BaseModel):
    email: EmailStr
    username: str = Field(min_length=3, max_length=20)
    password: str = Field(min_length=8, max_length=128)
    current_email: EmailStr | None = None


class AdminBootstrapResponse(BaseModel):
    message: str
    email: EmailStr
    username: str
