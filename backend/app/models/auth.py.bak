from typing import Literal,Optional
from pydantic import BaseModel,EmailStr,Field
class RegisterRequest(BaseModel):
    full_name:str=Field(min_length=2,max_length=120)
    email:EmailStr
    password:str=Field(min_length=8)
    phone:Optional[str]=None
    whatsapp_number:Optional[str]=None
    role:Literal['customer','broker']='customer'
class LoginRequest(BaseModel):
    email:EmailStr
    password:str
