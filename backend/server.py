from fastapi import FastAPI, APIRouter, HTTPException, Depends, BackgroundTasks, Query, UploadFile, File, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
from bson import ObjectId
import mercadopago
import base64
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Mercado Pago
MP_ACCESS_TOKEN = os.environ.get('MERCADO_PAGO_ACCESS_TOKEN', '')
sdk = mercadopago.SDK(MP_ACCESS_TOKEN) if MP_ACCESS_TOKEN else None

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'cnhfacil-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24 * 30  # 30 days

# Admin Email (único dono) - só funciona após cadastro
OWNER_EMAIL = "danielpedroribeirodasilva@gmail.com"

# Create the main app
app = FastAPI(title="CNH FÁCIL API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ============ ENUMS ============
class UserRole(str, Enum):
    CLIENT = "client"  # Grátis, apenas visualiza
    INSTRUCTOR = "instructor"  # R$500/30 dias
    PREMIUM = "premium"  # R$300/90 dias (adicional)
    ADMIN = "admin"  # Dono total
    SUB_ADMIN = "sub_admin"  # Sub-dono

class PaymentStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    EXPIRED = "expired"

class ServiceStatus(str, Enum):
    ACTIVE = "active"
    COMPLETED = "completed"
    CANCELLED = "cancelled"

class ContactPreference(str, Enum):
    WHATSAPP = "whatsapp"
    INTERNAL = "internal"

# ============ PYDANTIC MODELS ============
class UserRegister(BaseModel):
    name: str
    cpf: str
    email: EmailStr
    phone: str
    password: str
    city: str
    state: str
    accepted_terms: bool = True

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class RoleSelection(BaseModel):
    role: UserRole

class ServiceCreate(BaseModel):
    title: str
    description: Optional[str] = None
    categories: List[str] = []  # A, B, C, D
    price: float
    available_hours: str  # Ex: "08:00-18:00"
    available_days: List[str] = []  # Ex: ["seg", "ter", "qua"]

class ServiceUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    categories: Optional[List[str]] = None
    price: Optional[float] = None
    available_hours: Optional[str] = None
    available_days: Optional[List[str]] = None
    status: Optional[ServiceStatus] = None

class MessageCreate(BaseModel):
    receiver_id: str
    content: str
    service_id: Optional[str] = None

class PaymentCreate(BaseModel):
    plan_type: str  # "instructor" ou "premium"

class ContactPreferenceUpdate(BaseModel):
    preference: ContactPreference

class RoleAssign(BaseModel):
    user_id: str
    role: UserRole
    duration_days: Optional[int] = None

# ============ HELPERS ============
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, email: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    payload = decode_token(credentials.credentials)
    user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    
    # Check if subscription expired (not for admin/sub_admin/client)
    if user.get("role") in [UserRole.INSTRUCTOR, UserRole.PREMIUM]:
        expires_at = user.get("subscription_expires_at")
        if expires_at:
            expires_dt = datetime.fromisoformat(expires_at.replace('Z', '+00:00')) if isinstance(expires_at, str) else expires_at
            if datetime.now(timezone.utc) > expires_dt:
                # Auto-block expired subscriptions
                await db.users.update_one(
                    {"id": user["id"]},
                    {"$set": {"blocked": True, "block_reason": "Assinatura expirada"}}
                )
                user["blocked"] = True
    
    return user

async def require_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    user = await get_current_user(credentials)
    if user.get("role") not in [UserRole.ADMIN, UserRole.SUB_ADMIN]:
        raise HTTPException(status_code=403, detail="Acesso administrativo necessário")
    return user

async def require_owner(credentials: HTTPAuthorizationCredentials = Depends(security)):
    user = await get_current_user(credentials)
    if user.get("role") != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Apenas o dono pode fazer isso")
    return user

async def require_instructor(credentials: HTTPAuthorizationCredentials = Depends(security)):
    user = await get_current_user(credentials)
    if user.get("role") not in [UserRole.INSTRUCTOR, UserRole.PREMIUM, UserRole.ADMIN, UserRole.SUB_ADMIN]:
        raise HTTPException(status_code=403, detail="Apenas instrutores podem fazer isso")
    if user.get("blocked") and user.get("role") not in [UserRole.ADMIN, UserRole.SUB_ADMIN]:
        raise HTTPException(status_code=403, detail="Sua conta está bloqueada. Renove sua assinatura.")
    return user

def serialize_doc(doc: dict) -> dict:
    if doc and "_id" in doc:
        del doc["_id"]
    return doc

def calculate_remaining_days(expires_at: str) -> int:
    if not expires_at:
        return 0
    try:
        expires_dt = datetime.fromisoformat(expires_at.replace('Z', '+00:00')) if isinstance(expires_at, str) else expires_at
        remaining = (expires_dt - datetime.now(timezone.utc)).days
        return max(0, remaining)
    except:
        return 0

# ============ AUTH ROUTES ============
@api_router.post("/auth/register")
async def register(data: UserRegister):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    existing_cpf = await db.users.find_one({"cpf": data.cpf})
    if existing_cpf:
        raise HTTPException(status_code=400, detail="CPF já cadastrado")
    
    # Check if this is the owner email
    is_owner = data.email == OWNER_EMAIL
    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    user = {
        "id": user_id,
        "name": data.name,
        "cpf": data.cpf,
        "email": data.email,
        "phone": data.phone,
        "password_hash": hash_password(data.password),
        "city": data.city,
        "state": data.state,
        "role": UserRole.ADMIN if is_owner else UserRole.CLIENT,
        "blocked": False,
        "block_reason": None,
        "subscription_expires_at": None,  # Admin/Client don't need
        "contact_preference": ContactPreference.INTERNAL,
        "accepted_terms": data.accepted_terms,
        "created_at": now,
        "updated_at": now,
        "notifications": []
    }
    
    await db.users.insert_one(user)
    token = create_token(user_id, data.email)
    
    return {
        "token": token,
        "user": {
            "id": user_id,
            "name": data.name,
            "email": data.email,
            "phone": data.phone,
            "city": data.city,
            "state": data.state,
            "role": user["role"],
            "blocked": False,
            "subscription_expires_at": None,
            "remaining_days": None,
            "created_at": now
        }
    }

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    
    # Check if blocked (admins never blocked)
    is_admin = user.get("role") in [UserRole.ADMIN, UserRole.SUB_ADMIN]
    if user.get("blocked") and not is_admin:
        # Return special response for blocked users
        return {
            "token": create_token(user["id"], user["email"]),
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "role": user.get("role"),
                "blocked": True,
                "block_reason": user.get("block_reason", "Assinatura expirada"),
                "remaining_days": 0
            },
            "blocked": True
        }
    
    token = create_token(user["id"], user["email"])
    remaining_days = calculate_remaining_days(user.get("subscription_expires_at"))
    
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "phone": user["phone"],
            "city": user.get("city"),
            "state": user.get("state"),
            "role": user.get("role"),
            "blocked": user.get("blocked", False),
            "subscription_expires_at": user.get("subscription_expires_at"),
            "remaining_days": remaining_days,
            "contact_preference": user.get("contact_preference"),
            "created_at": user["created_at"]
        }
    }

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    is_admin = user.get("role") in [UserRole.ADMIN, UserRole.SUB_ADMIN]
    remaining_days = calculate_remaining_days(user.get("subscription_expires_at")) if not is_admin else None
    
    # Count unread messages
    unread_count = await db.messages.count_documents({
        "receiver_id": user["id"],
        "read": False
    })
    
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "phone": user["phone"],
        "city": user.get("city"),
        "state": user.get("state"),
        "role": user.get("role"),
        "blocked": user.get("blocked", False) and not is_admin,
        "block_reason": user.get("block_reason"),
        "subscription_expires_at": user.get("subscription_expires_at"),
        "remaining_days": remaining_days,
        "contact_preference": user.get("contact_preference"),
        "unread_messages": unread_count,
        "created_at": user["created_at"]
    }

# ============ PLANS & PAYMENTS ============
@api_router.get("/plans")
async def get_plans():
    return [
        {
            "id": "instructor",
            "name": "Plano Instrutor",
            "description": "Crie seus serviços e apareça na busca de instrutores",
            "price": 500.00,
            "duration_days": 30,
            "features": [
                "Criar e gerenciar serviços",
                "Aparecer na busca de instrutores",
                "Receber mensagens de clientes",
                "Cronômetro de 30 dias"
            ]
        },
        {
            "id": "premium",
            "name": "Plano Premium",
            "description": "Destaque no topo da busca + benefícios exclusivos",
            "price": 300.00,
            "duration_days": 90,
            "features": [
                "Todos os benefícios do Instrutor",
                "Aparecer no TOPO da busca",
                "Badge Premium visível",
                "Cronômetro de 90 dias",
                "Suporte prioritário"
            ]
        }
    ]

@api_router.post("/payments/create")
async def create_payment(data: PaymentCreate, user: dict = Depends(get_current_user)):
    # Define plan prices
    plans = {
        "instructor": {"price": 500.00, "duration": 30, "name": "Plano Instrutor"},
        "premium": {"price": 300.00, "duration": 90, "name": "Plano Premium"}
    }
    
    if data.plan_type not in plans:
        raise HTTPException(status_code=400, detail="Plano inválido")
    
    plan = plans[data.plan_type]
    payment_id = str(uuid.uuid4())
    external_ref = f"cnhfacil_{user['id']}_{payment_id}"
    
    # Create Mercado Pago PIX payment
    pix_data = {
        "qr_code_base64": "",
        "qr_code": "",
        "mp_payment_id": ""
    }
    
    if sdk:
        try:
            payment_data = {
                "transaction_amount": float(plan["price"]),
                "payment_method_id": "pix",
                "payer": {
                    "email": user["email"],
                    "first_name": user["name"].split()[0] if user["name"] else "User",
                    "last_name": user["name"].split()[-1] if len(user["name"].split()) > 1 else "User"
                },
                "description": f"CNH FÁCIL - {plan['name']}",
                "external_reference": external_ref
            }
            
            result = sdk.payment().create(payment_data)
            
            if result.get("status") == 201:
                response = result.get("response", {})
                poi = response.get("point_of_interaction", {}).get("transaction_data", {})
                pix_data = {
                    "qr_code_base64": poi.get("qr_code_base64", ""),
                    "qr_code": poi.get("qr_code", ""),
                    "mp_payment_id": str(response.get("id", ""))
                }
            else:
                logger.error(f"Mercado Pago error: {result}")
        except Exception as e:
            logger.error(f"Mercado Pago exception: {e}")
    
    payment = {
        "id": payment_id,
        "user_id": user["id"],
        "plan_type": data.plan_type,
        "plan_name": plan["name"],
        "amount": plan["price"],
        "duration_days": plan["duration"],
        "status": PaymentStatus.PENDING,
        "external_reference": external_ref,
        "mp_payment_id": pix_data["mp_payment_id"],
        "pix_qr_code_base64": pix_data["qr_code_base64"],
        "pix_copy_paste": pix_data["qr_code"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.payments.insert_one(payment)
    
    return {
        "payment_id": payment_id,
        "plan_name": plan["name"],
        "amount": plan["price"],
        "duration_days": plan["duration"],
        "pix_qr_code_base64": pix_data["qr_code_base64"],
        "pix_copy_paste": pix_data["qr_code"],
        "status": PaymentStatus.PENDING
    }

@api_router.get("/payments/{payment_id}/status")
async def get_payment_status(payment_id: str, user: dict = Depends(get_current_user)):
    payment = await db.payments.find_one({"id": payment_id, "user_id": user["id"]}, {"_id": 0})
    if not payment:
        raise HTTPException(status_code=404, detail="Pagamento não encontrado")
    return {"status": payment["status"], "payment": payment}

@api_router.post("/payments/{payment_id}/confirm")
async def confirm_payment(payment_id: str, user: dict = Depends(get_current_user)):
    """Simula confirmação de pagamento (em produção seria via webhook)"""
    payment = await db.payments.find_one({"id": payment_id, "user_id": user["id"]})
    if not payment:
        raise HTTPException(status_code=404, detail="Pagamento não encontrado")
    
    if payment["status"] == PaymentStatus.APPROVED:
        raise HTTPException(status_code=400, detail="Pagamento já foi aprovado")
    
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(days=payment["duration_days"])
    
    # Determine new role based on plan
    new_role = UserRole.PREMIUM if payment["plan_type"] == "premium" else UserRole.INSTRUCTOR
    
    # Update payment status
    await db.payments.update_one(
        {"id": payment_id},
        {"$set": {"status": PaymentStatus.APPROVED, "approved_at": now.isoformat()}}
    )
    
    # Update user subscription
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            "role": new_role,
            "subscription_expires_at": expires_at.isoformat(),
            "blocked": False,
            "block_reason": None,
            "updated_at": now.isoformat()
        }}
    )
    
    return {
        "message": "Pagamento confirmado! Sua assinatura foi ativada.",
        "role": new_role,
        "expires_at": expires_at.isoformat(),
        "remaining_days": payment["duration_days"]
    }

@api_router.get("/payments/my")
async def get_my_payments(user: dict = Depends(get_current_user)):
    payments = await db.payments.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return payments

# ============ WEBHOOK MERCADO PAGO ============
@api_router.post("/webhook/mercadopago")
async def mercadopago_webhook(data: dict = {}):
    logger.info(f"Webhook received: {data}")
    
    payment_id = data.get("data", {}).get("id")
    if not payment_id:
        return {"status": "ignored"}
    
    if sdk:
        try:
            result = sdk.payment().get(payment_id)
            if result.get("status") == 200:
                mp_payment = result.get("response", {})
                status = mp_payment.get("status")
                external_ref = mp_payment.get("external_reference", "")
                
                our_payment = await db.payments.find_one({"external_reference": external_ref})
                if our_payment and status == "approved":
                    now = datetime.now(timezone.utc)
                    expires_at = now + timedelta(days=our_payment["duration_days"])
                    new_role = UserRole.PREMIUM if our_payment["plan_type"] == "premium" else UserRole.INSTRUCTOR
                    
                    await db.payments.update_one(
                        {"id": our_payment["id"]},
                        {"$set": {"status": PaymentStatus.APPROVED, "approved_at": now.isoformat()}}
                    )
                    
                    await db.users.update_one(
                        {"id": our_payment["user_id"]},
                        {"$set": {
                            "role": new_role,
                            "subscription_expires_at": expires_at.isoformat(),
                            "blocked": False,
                            "block_reason": None
                        }}
                    )
        except Exception as e:
            logger.error(f"Webhook error: {e}")
    
    return {"status": "ok"}

# ============ SERVICES (Instrutores) ============
@api_router.post("/services")
async def create_service(data: ServiceCreate, user: dict = Depends(require_instructor)):
    service_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    service = {
        "id": service_id,
        "instructor_id": user["id"],
        "instructor_name": user["name"],
        "instructor_phone": user["phone"],
        "instructor_city": user.get("city"),
        "instructor_state": user.get("state"),
        "instructor_role": user.get("role"),
        "contact_preference": user.get("contact_preference", ContactPreference.INTERNAL),
        "title": data.title,
        "description": data.description,
        "categories": data.categories,
        "price": data.price,
        "available_hours": data.available_hours,
        "available_days": data.available_days,
        "status": ServiceStatus.ACTIVE,
        "created_at": now,
        "updated_at": now
    }
    
    await db.services.insert_one(service)
    
    return {"message": "Serviço criado com sucesso!", "service": serialize_doc(service)}

@api_router.get("/services/my")
async def get_my_services(user: dict = Depends(require_instructor)):
    services = await db.services.find(
        {"instructor_id": user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return services

@api_router.put("/services/{service_id}")
async def update_service(service_id: str, data: ServiceUpdate, user: dict = Depends(require_instructor)):
    service = await db.services.find_one({"id": service_id, "instructor_id": user["id"]})
    if not service:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")
    
    update_data = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if data.title is not None:
        update_data["title"] = data.title
    if data.description is not None:
        update_data["description"] = data.description
    if data.categories is not None:
        update_data["categories"] = data.categories
    if data.price is not None:
        update_data["price"] = data.price
    if data.available_hours is not None:
        update_data["available_hours"] = data.available_hours
    if data.available_days is not None:
        update_data["available_days"] = data.available_days
    if data.status is not None:
        update_data["status"] = data.status
    
    await db.services.update_one({"id": service_id}, {"$set": update_data})
    
    return {"message": "Serviço atualizado"}

@api_router.post("/services/{service_id}/complete")
async def complete_service(service_id: str, user: dict = Depends(require_instructor)):
    """Marca serviço como concluído - bloqueia novas mensagens"""
    service = await db.services.find_one({"id": service_id, "instructor_id": user["id"]})
    if not service:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")
    
    await db.services.update_one(
        {"id": service_id},
        {"$set": {"status": ServiceStatus.COMPLETED, "completed_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"message": "Serviço marcado como concluído"}

@api_router.delete("/services/{service_id}")
async def delete_service(service_id: str, user: dict = Depends(require_instructor)):
    service = await db.services.find_one({"id": service_id, "instructor_id": user["id"]})
    if not service:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")
    
    await db.services.delete_one({"id": service_id})
    return {"message": "Serviço removido"}

# ============ BUSCA DE INSTRUTORES (Para Clientes) ============
@api_router.get("/instructors/search")
async def search_instructors(
    city: Optional[str] = None,
    state: Optional[str] = None,
    category: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    """Busca instrutores - Premium aparecem primeiro"""
    # Use user's city/state if not provided
    search_city = city or user.get("city")
    search_state = state or user.get("state")
    
    query = {"status": ServiceStatus.ACTIVE}
    
    if search_city:
        query["instructor_city"] = {"$regex": search_city, "$options": "i"}
    if search_state:
        query["instructor_state"] = search_state
    if category:
        query["categories"] = category
    
    services = await db.services.find(query, {"_id": 0}).to_list(500)
    
    # Sort: Premium first, then by most recent
    def sort_key(s):
        is_premium = s.get("instructor_role") == UserRole.PREMIUM
        created = s.get("created_at", "")
        return (not is_premium, -hash(created))
    
    services.sort(key=sort_key)
    
    return services

@api_router.get("/instructors/{instructor_id}")
async def get_instructor_profile(instructor_id: str, user: dict = Depends(get_current_user)):
    instructor = await db.users.find_one(
        {"id": instructor_id, "role": {"$in": [UserRole.INSTRUCTOR, UserRole.PREMIUM, UserRole.ADMIN, UserRole.SUB_ADMIN]}},
        {"_id": 0, "password_hash": 0}
    )
    if not instructor:
        raise HTTPException(status_code=404, detail="Instrutor não encontrado")
    
    services = await db.services.find(
        {"instructor_id": instructor_id, "status": ServiceStatus.ACTIVE},
        {"_id": 0}
    ).to_list(100)
    
    return {
        "id": instructor["id"],
        "name": instructor["name"],
        "phone": instructor["phone"],
        "city": instructor.get("city"),
        "state": instructor.get("state"),
        "role": instructor.get("role"),
        "contact_preference": instructor.get("contact_preference"),
        "is_premium": instructor.get("role") == UserRole.PREMIUM,
        "services": services
    }

# ============ MESSAGES ============
@api_router.post("/messages")
async def send_message(data: MessageCreate, user: dict = Depends(get_current_user)):
    # Check if service is still active (not completed)
    if data.service_id:
        service = await db.services.find_one({"id": data.service_id})
        if service and service.get("status") == ServiceStatus.COMPLETED:
            raise HTTPException(status_code=400, detail="Este serviço já foi concluído")
    
    receiver = await db.users.find_one({"id": data.receiver_id})
    if not receiver:
        raise HTTPException(status_code=404, detail="Destinatário não encontrado")
    
    message_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    message = {
        "id": message_id,
        "sender_id": user["id"],
        "sender_name": user["name"],
        "receiver_id": data.receiver_id,
        "content": data.content,
        "service_id": data.service_id,
        "read": False,
        "created_at": now
    }
    
    await db.messages.insert_one(message)
    
    # Add notification to receiver
    notification = {
        "id": str(uuid.uuid4()),
        "type": "new_message",
        "message": f"Nova mensagem de {user['name']}",
        "from_user": user["name"],
        "message_id": message_id,
        "read": False,
        "created_at": now
    }
    
    await db.users.update_one(
        {"id": data.receiver_id},
        {"$push": {"notifications": notification}}
    )
    
    return {"message": "Mensagem enviada", "message_id": message_id}

@api_router.get("/messages")
async def get_messages(user: dict = Depends(get_current_user)):
    # Get messages where user is sender or receiver
    messages = await db.messages.find(
        {"$or": [{"sender_id": user["id"]}, {"receiver_id": user["id"]}]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    
    # Group by conversation
    conversations = {}
    for msg in messages:
        other_id = msg["receiver_id"] if msg["sender_id"] == user["id"] else msg["sender_id"]
        if other_id not in conversations:
            conversations[other_id] = {
                "user_id": other_id,
                "user_name": msg.get("sender_name") if msg["sender_id"] != user["id"] else None,
                "messages": [],
                "unread_count": 0
            }
        conversations[other_id]["messages"].append(msg)
        if msg["receiver_id"] == user["id"] and not msg.get("read"):
            conversations[other_id]["unread_count"] += 1
    
    # Get user names for conversations
    for conv_id in conversations:
        if not conversations[conv_id]["user_name"]:
            other_user = await db.users.find_one({"id": conv_id}, {"name": 1})
            if other_user:
                conversations[conv_id]["user_name"] = other_user["name"]
    
    return list(conversations.values())

@api_router.put("/messages/{message_id}/read")
async def mark_message_read(message_id: str, user: dict = Depends(get_current_user)):
    await db.messages.update_one(
        {"id": message_id, "receiver_id": user["id"]},
        {"$set": {"read": True}}
    )
    return {"message": "Marcado como lido"}

@api_router.get("/notifications")
async def get_notifications(user: dict = Depends(get_current_user)):
    user_data = await db.users.find_one({"id": user["id"]}, {"notifications": 1})
    notifications = user_data.get("notifications", []) if user_data else []
    # Return most recent first
    notifications.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return notifications[:50]

@api_router.put("/notifications/read-all")
async def mark_all_notifications_read(user: dict = Depends(get_current_user)):
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"notifications.$[].read": True}}
    )
    return {"message": "Todas notificações marcadas como lidas"}

# ============ USER SETTINGS ============
@api_router.put("/settings/contact-preference")
async def update_contact_preference(data: ContactPreferenceUpdate, user: dict = Depends(get_current_user)):
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"contact_preference": data.preference, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Update all active services
    await db.services.update_many(
        {"instructor_id": user["id"]},
        {"$set": {"contact_preference": data.preference}}
    )
    
    return {"message": "Preferência de contato atualizada"}

# ============ ADMIN ROUTES ============
@api_router.get("/admin/stats", dependencies=[Depends(require_admin)])
async def admin_stats():
    total_users = await db.users.count_documents({})
    clients = await db.users.count_documents({"role": UserRole.CLIENT})
    instructors = await db.users.count_documents({"role": UserRole.INSTRUCTOR})
    premiums = await db.users.count_documents({"role": UserRole.PREMIUM})
    blocked = await db.users.count_documents({"blocked": True})
    active_services = await db.services.count_documents({"status": ServiceStatus.ACTIVE})
    
    payments = await db.payments.find({"status": PaymentStatus.APPROVED}, {"amount": 1}).to_list(10000)
    total_revenue = sum(p.get("amount", 0) for p in payments)
    
    return {
        "users": {
            "total": total_users,
            "clients": clients,
            "instructors": instructors,
            "premiums": premiums,
            "blocked": blocked
        },
        "services": {
            "active": active_services
        },
        "revenue": {
            "total": total_revenue,
            "currency": "BRL"
        }
    }

@api_router.get("/admin/users", dependencies=[Depends(require_admin)])
async def admin_get_users(
    role: Optional[str] = None,
    blocked: Optional[bool] = None,
    page: int = 1,
    limit: int = 50
):
    query = {}
    if role:
        query["role"] = role
    if blocked is not None:
        query["blocked"] = blocked
    
    skip = (page - 1) * limit
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).skip(skip).limit(limit).to_list(limit)
    total = await db.users.count_documents(query)
    
    # Add remaining days to each user
    for u in users:
        u["remaining_days"] = calculate_remaining_days(u.get("subscription_expires_at"))
    
    return {"users": users, "total": total, "page": page, "limit": limit}

@api_router.get("/admin/users/{user_id}", dependencies=[Depends(require_admin)])
async def admin_get_user(user_id: str):
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    
    services = await db.services.find({"instructor_id": user_id}, {"_id": 0}).to_list(100)
    payments = await db.payments.find({"user_id": user_id}, {"_id": 0}).to_list(100)
    
    user["remaining_days"] = calculate_remaining_days(user.get("subscription_expires_at"))
    
    return {"user": user, "services": services, "payments": payments}

@api_router.post("/admin/users/{user_id}/assign-role", dependencies=[Depends(require_admin)])
async def admin_assign_role(user_id: str, data: RoleAssign, admin: dict = Depends(require_admin)):
    """Admin assigns role to user (can give Premium without payment)"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    
    # Only owner can assign admin/sub_admin roles
    if data.role in [UserRole.ADMIN, UserRole.SUB_ADMIN] and admin.get("role") != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Apenas o dono pode atribuir cargos administrativos")
    
    update_data = {
        "role": data.role,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Set expiration for instructor/premium
    if data.role in [UserRole.INSTRUCTOR, UserRole.PREMIUM]:
        duration = data.duration_days or (30 if data.role == UserRole.INSTRUCTOR else 90)
        update_data["subscription_expires_at"] = (datetime.now(timezone.utc) + timedelta(days=duration)).isoformat()
        update_data["blocked"] = False
        update_data["block_reason"] = None
    elif data.role in [UserRole.ADMIN, UserRole.SUB_ADMIN, UserRole.CLIENT]:
        update_data["subscription_expires_at"] = None
        update_data["blocked"] = False
        update_data["block_reason"] = None
    
    await db.users.update_one({"id": user_id}, {"$set": update_data})
    
    return {"message": f"Cargo {data.role} atribuído com sucesso"}

@api_router.put("/admin/users/{user_id}/block", dependencies=[Depends(require_admin)])
async def admin_block_user(user_id: str, reason: str = "Bloqueado pelo administrador"):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    
    if user.get("role") == UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Não é possível bloquear o dono")
    
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"blocked": True, "block_reason": reason}}
    )
    
    # Deactivate user's services
    await db.services.update_many(
        {"instructor_id": user_id},
        {"$set": {"status": ServiceStatus.CANCELLED}}
    )
    
    return {"message": "Usuário bloqueado"}

@api_router.put("/admin/users/{user_id}/unblock", dependencies=[Depends(require_admin)])
async def admin_unblock_user(user_id: str):
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"blocked": False, "block_reason": None}}
    )
    return {"message": "Usuário desbloqueado"}

@api_router.delete("/admin/users/{user_id}", dependencies=[Depends(require_owner)])
async def admin_delete_user(user_id: str):
    user = await db.users.find_one({"id": user_id})
    if user and user.get("role") == UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Não é possível excluir o dono")
    
    await db.users.delete_one({"id": user_id})
    await db.services.delete_many({"instructor_id": user_id})
    await db.payments.delete_many({"user_id": user_id})
    await db.messages.delete_many({"$or": [{"sender_id": user_id}, {"receiver_id": user_id}]})
    
    return {"message": "Usuário excluído"}

@api_router.get("/admin/payments", dependencies=[Depends(require_admin)])
async def admin_get_payments(status: Optional[str] = None, page: int = 1, limit: int = 50):
    query = {}
    if status:
        query["status"] = status
    
    skip = (page - 1) * limit
    payments = await db.payments.find(query, {"_id": 0}).skip(skip).limit(limit).sort("created_at", -1).to_list(limit)
    total = await db.payments.count_documents(query)
    
    # Get user names
    for p in payments:
        user = await db.users.find_one({"id": p["user_id"]}, {"name": 1, "email": 1})
        if user:
            p["user_name"] = user.get("name")
            p["user_email"] = user.get("email")
    
    # Stats
    all_approved = await db.payments.find({"status": PaymentStatus.APPROVED}, {"amount": 1}).to_list(10000)
    all_pending = await db.payments.find({"status": PaymentStatus.PENDING}, {"amount": 1}).to_list(10000)
    
    return {
        "payments": payments,
        "total": total,
        "stats": {
            "total_revenue": sum(p.get("amount", 0) for p in all_approved),
            "pending_amount": sum(p.get("amount", 0) for p in all_pending),
            "approved_count": len(all_approved),
            "pending_count": len(all_pending)
        }
    }

@api_router.get("/admin/services", dependencies=[Depends(require_admin)])
async def admin_get_services(status: Optional[str] = None):
    query = {}
    if status:
        query["status"] = status
    
    services = await db.services.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return services

# ============ ROOT ============
@api_router.get("/")
async def root():
    return {"message": "CNH FÁCIL API", "version": "2.0.0"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
