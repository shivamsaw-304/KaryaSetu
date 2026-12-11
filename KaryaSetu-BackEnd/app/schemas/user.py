
from pydantic import BaseModel, Field, EmailStr


# Client Registration Schema
class ClientRegister(BaseModel):

    name: str = Field(min_length=3, max_length=50)
    email: EmailStr
    mobile: str
    password: str = Field(min_length=8)

# Helper Registration Schema
class HelperRegister(BaseModel):
    name: str = Field(min_length=3, max_length=50)
    email: EmailStr
    mobile: str
    password: str = Field(min_length=8)
