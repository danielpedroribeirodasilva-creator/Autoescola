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
JWT_EXPIRATION_HOURS = 24 * 7  # 7 days

# Fixed Admin Emails
ADMIN_EMAILS = [
    "danielpedroribeirodasilva@gmail.com",
    "danielribeir.adresgate@gmail.com", 
    "danielribeiro.adresgat@gmal.com"
]

# Create the main app
app = FastAPI(title="CNH FÁCIL API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ============ ENUMS ============
class UserType(str, Enum):
    CLIENT = "client"
    INSTRUCTOR = "instructor"
    INSTRUCTOR_PREMIUM = "instructor_premium"
    DRIVING_SCHOOL = "driving_school"
    ADMIN = "admin"

class PaymentStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    EXPIRED = "expired"

class DocumentStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"

# ============ PYDANTIC MODELS ============
class UserRegister(BaseModel):
    name: str
    cpf: str
    email: EmailStr
    phone: str
    password: str
    accepted_terms: bool = True

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class ProfileSelection(BaseModel):
    user_type: UserType

class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    cpf: str
    user_type: Optional[str] = None
    profile_completed: bool = False
    subscription_active: bool = False
    subscription_expires_at: Optional[str] = None
    blocked: bool = False
    is_admin: bool = False
    created_at: str

class InstructorProfile(BaseModel):
    bio: Optional[str] = None
    categories: List[str] = []  # A, B, C, D, E
    price_per_hour: Optional[float] = None
    vehicle_model: Optional[str] = None
    vehicle_year: Optional[int] = None
    vehicle_adapted: bool = False
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    available: bool = True

class DrivingSchoolProfile(BaseModel):
    company_name: str
    cnpj: str
    address: str
    city: str
    state: str
    categories: List[str] = []
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class PlanCreate(BaseModel):
    name: str
    description: str
    price: float
    duration_days: int
    user_type: UserType
    features: List[str] = []

class PlanResponse(BaseModel):
    id: str
    name: str
    description: str
    price: float
    duration_days: int
    user_type: str
    features: List[str]
    active: bool

class PaymentCreate(BaseModel):
    plan_id: str

class ReviewCreate(BaseModel):
    provider_id: str
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = None

class LocationUpdate(BaseModel):
    latitude: float
    longitude: float

# ============ HELPERS ============
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, email: str, is_admin: bool = False) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "is_admin": is_admin,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    payload = decode_token(credentials.credentials)
    user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

async def require_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    payload = decode_token(credentials.credentials)
    user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
    if not user or (not user.get("is_admin") and user.get("email") not in ADMIN_EMAILS):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

def serialize_doc(doc: dict) -> dict:
    if doc and "_id" in doc:
        del doc["_id"]
    return doc

# ============ AUTH ROUTES ============
@api_router.post("/auth/register")
async def register(data: UserRegister):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    existing_cpf = await db.users.find_one({"cpf": data.cpf})
    if existing_cpf:
        raise HTTPException(status_code=400, detail="CPF already registered")
    
    is_admin = data.email in ADMIN_EMAILS
    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    user = {
        "id": user_id,
        "name": data.name,
        "cpf": data.cpf,
        "email": data.email,
        "phone": data.phone,
        "password_hash": hash_password(data.password),
        "user_type": UserType.ADMIN if is_admin else None,
        "profile_completed": is_admin,
        "subscription_active": is_admin,
        "subscription_expires_at": None,
        "blocked": False,
        "is_admin": is_admin,
        "accepted_terms": data.accepted_terms,
        "created_at": now,
        "updated_at": now,
        "instructor_profile": None,
        "school_profile": None,
        "documents": [],
        "reviews_received": [],
        "average_rating": 0.0,
        "total_reviews": 0
    }
    
    await db.users.insert_one(user)
    token = create_token(user_id, data.email, is_admin)
    
    return {
        "token": token,
        "user": {
            "id": user_id,
            "name": data.name,
            "email": data.email,
            "phone": data.phone,
            "cpf": data.cpf,
            "user_type": user["user_type"],
            "profile_completed": user["profile_completed"],
            "subscription_active": user["subscription_active"],
            "blocked": False,
            "is_admin": is_admin,
            "created_at": now
        }
    }

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Check if blocked (admins never blocked)
    is_admin = user.get("is_admin") or user.get("email") in ADMIN_EMAILS
    if user.get("blocked") and not is_admin:
        raise HTTPException(status_code=403, detail="Account blocked due to payment issues")
    
    token = create_token(user["id"], user["email"], is_admin)
    
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "phone": user["phone"],
            "cpf": user["cpf"],
            "user_type": user.get("user_type"),
            "profile_completed": user.get("profile_completed", False),
            "subscription_active": user.get("subscription_active", False),
            "subscription_expires_at": user.get("subscription_expires_at"),
            "blocked": user.get("blocked", False),
            "is_admin": is_admin,
            "created_at": user["created_at"]
        }
    }

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    is_admin = user.get("is_admin") or user.get("email") in ADMIN_EMAILS
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "phone": user["phone"],
        "cpf": user["cpf"],
        "user_type": user.get("user_type"),
        "profile_completed": user.get("profile_completed", False),
        "subscription_active": user.get("subscription_active", False) or is_admin,
        "subscription_expires_at": user.get("subscription_expires_at"),
        "blocked": user.get("blocked", False) and not is_admin,
        "is_admin": is_admin,
        "instructor_profile": user.get("instructor_profile"),
        "school_profile": user.get("school_profile"),
        "average_rating": user.get("average_rating", 0),
        "total_reviews": user.get("total_reviews", 0),
        "created_at": user["created_at"]
    }

# ============ PROFILE ROUTES ============
@api_router.post("/profile/select-type")
async def select_profile_type(data: ProfileSelection, user: dict = Depends(get_current_user)):
    if user.get("user_type") and not user.get("is_admin"):
        raise HTTPException(status_code=400, detail="Profile type already selected")
    
    now = datetime.now(timezone.utc)
    update_data = {
        "user_type": data.user_type,
        "updated_at": now.isoformat()
    }
    
    # Premium instructors get 3 months free
    if data.user_type == UserType.INSTRUCTOR_PREMIUM:
        update_data["subscription_active"] = True
        update_data["subscription_expires_at"] = (now + timedelta(days=90)).isoformat()
        update_data["premium_trial_started"] = now.isoformat()
    
    # Clients get 30 days free
    elif data.user_type == UserType.CLIENT:
        update_data["subscription_active"] = True
        update_data["subscription_expires_at"] = (now + timedelta(days=30)).isoformat()
    
    await db.users.update_one({"id": user["id"]}, {"$set": update_data})
    
    return {"message": "Profile type selected", "user_type": data.user_type}

@api_router.put("/profile/instructor")
async def update_instructor_profile(data: InstructorProfile, user: dict = Depends(get_current_user)):
    if user.get("user_type") not in [UserType.INSTRUCTOR, UserType.INSTRUCTOR_PREMIUM]:
        raise HTTPException(status_code=403, detail="Only instructors can update this profile")
    
    profile_data = data.model_dump()
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            "instructor_profile": profile_data,
            "profile_completed": True,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    return {"message": "Profile updated", "profile": profile_data}

@api_router.put("/profile/school")
async def update_school_profile(data: DrivingSchoolProfile, user: dict = Depends(get_current_user)):
    if user.get("user_type") != UserType.DRIVING_SCHOOL:
        raise HTTPException(status_code=403, detail="Only driving schools can update this profile")
    
    profile_data = data.model_dump()
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            "school_profile": profile_data,
            "profile_completed": True,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    return {"message": "Profile updated", "profile": profile_data}

@api_router.put("/profile/location")
async def update_location(data: LocationUpdate, user: dict = Depends(get_current_user)):
    update_field = "instructor_profile" if user.get("user_type") in [UserType.INSTRUCTOR, UserType.INSTRUCTOR_PREMIUM] else "school_profile"
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            f"{update_field}.latitude": data.latitude,
            f"{update_field}.longitude": data.longitude,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    return {"message": "Location updated"}

# ============ PROVIDERS (INSTRUCTORS/SCHOOLS) ============
@api_router.get("/providers")
async def get_providers(
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    category: Optional[str] = None,
    min_rating: Optional[float] = None,
    max_price: Optional[float] = None,
    adapted: Optional[bool] = None,
    provider_type: Optional[str] = None
):
    query = {
        "user_type": {"$in": [UserType.INSTRUCTOR, UserType.INSTRUCTOR_PREMIUM, UserType.DRIVING_SCHOOL]},
        "profile_completed": True,
        "blocked": False,
        "subscription_active": True
    }
    
    if provider_type:
        if provider_type == "instructor":
            query["user_type"] = {"$in": [UserType.INSTRUCTOR, UserType.INSTRUCTOR_PREMIUM]}
        elif provider_type == "school":
            query["user_type"] = UserType.DRIVING_SCHOOL
    
    providers = await db.users.find(query, {"_id": 0, "password_hash": 0}).to_list(500)
    
    result = []
    for p in providers:
        profile = p.get("instructor_profile") or p.get("school_profile") or {}
        
        # Filter by category
        if category and category not in profile.get("categories", []):
            continue
        
        # Filter by rating
        if min_rating and p.get("average_rating", 0) < min_rating:
            continue
        
        # Filter by price
        if max_price and profile.get("price_per_hour", 0) > max_price:
            continue
        
        # Filter by adapted vehicle
        if adapted is not None and profile.get("vehicle_adapted") != adapted:
            continue
        
        result.append({
            "id": p["id"],
            "name": p["name"],
            "email": p["email"],
            "phone": p["phone"],
            "user_type": p["user_type"],
            "profile": profile,
            "average_rating": p.get("average_rating", 0),
            "total_reviews": p.get("total_reviews", 0),
            "is_premium": p["user_type"] == UserType.INSTRUCTOR_PREMIUM
        })
    
    # Sort: Premium first, then by rating
    result.sort(key=lambda x: (-x["is_premium"], -x["average_rating"]))
    
    return result

@api_router.get("/providers/{provider_id}")
async def get_provider(provider_id: str):
    provider = await db.users.find_one(
        {"id": provider_id, "user_type": {"$in": [UserType.INSTRUCTOR, UserType.INSTRUCTOR_PREMIUM, UserType.DRIVING_SCHOOL]}},
        {"_id": 0, "password_hash": 0}
    )
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")
    
    reviews = await db.reviews.find({"provider_id": provider_id}, {"_id": 0}).to_list(100)
    
    profile = provider.get("instructor_profile") or provider.get("school_profile") or {}
    
    return {
        "id": provider["id"],
        "name": provider["name"],
        "email": provider["email"],
        "phone": provider["phone"],
        "user_type": provider["user_type"],
        "profile": profile,
        "average_rating": provider.get("average_rating", 0),
        "total_reviews": provider.get("total_reviews", 0),
        "reviews": reviews,
        "is_premium": provider["user_type"] == UserType.INSTRUCTOR_PREMIUM
    }

# ============ REVIEWS ============
@api_router.post("/reviews")
async def create_review(data: ReviewCreate, user: dict = Depends(get_current_user)):
    if user.get("user_type") != UserType.CLIENT:
        raise HTTPException(status_code=403, detail="Only clients can create reviews")
    
    provider = await db.users.find_one({"id": data.provider_id})
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")
    
    review = {
        "id": str(uuid.uuid4()),
        "provider_id": data.provider_id,
        "client_id": user["id"],
        "client_name": user["name"],
        "rating": data.rating,
        "comment": data.comment,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.reviews.insert_one(review)
    
    # Update provider rating
    all_reviews = await db.reviews.find({"provider_id": data.provider_id}).to_list(1000)
    avg_rating = sum(r["rating"] for r in all_reviews) / len(all_reviews)
    
    await db.users.update_one(
        {"id": data.provider_id},
        {"$set": {"average_rating": round(avg_rating, 1), "total_reviews": len(all_reviews)}}
    )
    
    return {"message": "Review created", "review": serialize_doc(review)}

@api_router.get("/reviews/{provider_id}")
async def get_reviews(provider_id: str):
    reviews = await db.reviews.find({"provider_id": provider_id}, {"_id": 0}).to_list(100)
    return reviews

# ============ PLANS ============
@api_router.get("/plans")
async def get_plans(user_type: Optional[str] = None):
    query = {"active": True}
    if user_type:
        query["user_type"] = user_type
    
    plans = await db.plans.find(query, {"_id": 0}).to_list(100)
    return plans

@api_router.post("/plans", dependencies=[Depends(require_admin)])
async def create_plan(data: PlanCreate):
    plan = {
        "id": str(uuid.uuid4()),
        "name": data.name,
        "description": data.description,
        "price": data.price,
        "duration_days": data.duration_days,
        "user_type": data.user_type,
        "features": data.features,
        "active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.plans.insert_one(plan)
    return {"message": "Plan created", "plan": serialize_doc(plan)}

@api_router.put("/plans/{plan_id}", dependencies=[Depends(require_admin)])
async def update_plan(plan_id: str, data: PlanCreate):
    result = await db.plans.update_one(
        {"id": plan_id},
        {"$set": {
            "name": data.name,
            "description": data.description,
            "price": data.price,
            "duration_days": data.duration_days,
            "user_type": data.user_type,
            "features": data.features,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Plan not found")
    return {"message": "Plan updated"}

@api_router.delete("/plans/{plan_id}", dependencies=[Depends(require_admin)])
async def delete_plan(plan_id: str):
    await db.plans.update_one({"id": plan_id}, {"$set": {"active": False}})
    return {"message": "Plan deleted"}

# ============ PAYMENTS (MERCADO PAGO PIX) ============
@api_router.post("/payments/create")
async def create_payment(data: PaymentCreate, user: dict = Depends(get_current_user)):
    plan = await db.plans.find_one({"id": data.plan_id, "active": True}, {"_id": 0})
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    
    payment_id = str(uuid.uuid4())
    external_ref = f"cnhfacil_{user['id']}_{payment_id}"
    
    # Create Mercado Pago payment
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
        "plan_id": plan["id"],
        "plan_name": plan["name"],
        "amount": plan["price"],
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
        "pix_qr_code_base64": pix_data["qr_code_base64"],
        "pix_copy_paste": pix_data["qr_code"],
        "status": PaymentStatus.PENDING
    }

@api_router.get("/payments/{payment_id}/status")
async def get_payment_status(payment_id: str, user: dict = Depends(get_current_user)):
    payment = await db.payments.find_one({"id": payment_id, "user_id": user["id"]}, {"_id": 0})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    return {"status": payment["status"], "payment": payment}

@api_router.get("/payments/my")
async def get_my_payments(user: dict = Depends(get_current_user)):
    payments = await db.payments.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    return payments

# ============ WEBHOOK MERCADO PAGO ============
@api_router.post("/webhook/mercadopago")
async def mercadopago_webhook(background_tasks: BackgroundTasks, data: dict = {}):
    logger.info(f"Webhook received: {data}")
    
    payment_id = data.get("data", {}).get("id")
    if not payment_id:
        return {"status": "ignored"}
    
    # Fetch payment from Mercado Pago
    if sdk:
        try:
            result = sdk.payment().get(payment_id)
            if result.get("status") == 200:
                mp_payment = result.get("response", {})
                status = mp_payment.get("status")
                external_ref = mp_payment.get("external_reference", "")
                
                # Find our payment
                our_payment = await db.payments.find_one({"external_reference": external_ref})
                if our_payment:
                    new_status = PaymentStatus.APPROVED if status == "approved" else PaymentStatus.PENDING
                    
                    await db.payments.update_one(
                        {"id": our_payment["id"]},
                        {"$set": {"status": new_status, "updated_at": datetime.now(timezone.utc).isoformat()}}
                    )
                    
                    if new_status == PaymentStatus.APPROVED:
                        # Activate subscription
                        plan = await db.plans.find_one({"id": our_payment["plan_id"]})
                        if plan:
                            expires_at = datetime.now(timezone.utc) + timedelta(days=plan["duration_days"])
                            await db.users.update_one(
                                {"id": our_payment["user_id"]},
                                {"$set": {
                                    "subscription_active": True,
                                    "subscription_expires_at": expires_at.isoformat(),
                                    "blocked": False
                                }}
                            )
        except Exception as e:
            logger.error(f"Webhook processing error: {e}")
    
    return {"status": "ok"}

# ============ SIMULATE PAYMENT (FOR TESTING) ============
@api_router.post("/payments/{payment_id}/simulate-approval")
async def simulate_payment_approval(payment_id: str, user: dict = Depends(get_current_user)):
    payment = await db.payments.find_one({"id": payment_id, "user_id": user["id"]})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    
    plan = await db.plans.find_one({"id": payment["plan_id"]})
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    
    expires_at = datetime.now(timezone.utc) + timedelta(days=plan["duration_days"])
    
    await db.payments.update_one(
        {"id": payment_id},
        {"$set": {"status": PaymentStatus.APPROVED, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            "subscription_active": True,
            "subscription_expires_at": expires_at.isoformat(),
            "blocked": False
        }}
    )
    
    return {"message": "Payment approved", "subscription_expires_at": expires_at.isoformat()}

# ============ DOCUMENTS ============
@api_router.post("/documents/upload")
async def upload_document(
    document_type: str = Form(...),
    file: UploadFile = File(...),
    user: dict = Depends(get_current_user)
):
    content = await file.read()
    encoded = base64.b64encode(content).decode('utf-8')
    
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "type": document_type,
        "filename": file.filename,
        "content_base64": encoded,
        "status": DocumentStatus.PENDING,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.documents.insert_one(doc)
    
    return {"message": "Document uploaded", "document_id": doc["id"], "status": DocumentStatus.PENDING}

@api_router.get("/documents/my")
async def get_my_documents(user: dict = Depends(get_current_user)):
    docs = await db.documents.find({"user_id": user["id"]}, {"_id": 0, "content_base64": 0}).to_list(100)
    return docs

# ============ ADMIN ROUTES ============
@api_router.get("/admin/users", dependencies=[Depends(require_admin)])
async def admin_get_users(
    user_type: Optional[str] = None,
    blocked: Optional[bool] = None,
    page: int = 1,
    limit: int = 50
):
    query = {}
    if user_type:
        query["user_type"] = user_type
    if blocked is not None:
        query["blocked"] = blocked
    
    skip = (page - 1) * limit
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).skip(skip).limit(limit).to_list(limit)
    total = await db.users.count_documents(query)
    
    return {"users": users, "total": total, "page": page, "limit": limit}

@api_router.get("/admin/users/{user_id}", dependencies=[Depends(require_admin)])
async def admin_get_user(user_id: str):
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    documents = await db.documents.find({"user_id": user_id}, {"_id": 0, "content_base64": 0}).to_list(100)
    payments = await db.payments.find({"user_id": user_id}, {"_id": 0}).to_list(100)
    
    return {"user": user, "documents": documents, "payments": payments}

@api_router.put("/admin/users/{user_id}/block", dependencies=[Depends(require_admin)])
async def admin_block_user(user_id: str, reason: str = "Payment overdue"):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user.get("email") in ADMIN_EMAILS:
        raise HTTPException(status_code=403, detail="Cannot block admin users")
    
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"blocked": True, "block_reason": reason, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": "User blocked"}

@api_router.put("/admin/users/{user_id}/unblock", dependencies=[Depends(require_admin)])
async def admin_unblock_user(user_id: str):
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"blocked": False, "block_reason": None, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": "User unblocked"}

@api_router.delete("/admin/users/{user_id}", dependencies=[Depends(require_admin)])
async def admin_delete_user(user_id: str):
    user = await db.users.find_one({"id": user_id})
    if user and user.get("email") in ADMIN_EMAILS:
        raise HTTPException(status_code=403, detail="Cannot delete admin users")
    
    await db.users.delete_one({"id": user_id})
    await db.documents.delete_many({"user_id": user_id})
    await db.payments.delete_many({"user_id": user_id})
    await db.reviews.delete_many({"client_id": user_id})
    
    return {"message": "User deleted"}

@api_router.get("/admin/documents", dependencies=[Depends(require_admin)])
async def admin_get_documents(status: Optional[str] = None):
    query = {}
    if status:
        query["status"] = status
    
    docs = await db.documents.find(query, {"_id": 0}).to_list(500)
    return docs

@api_router.put("/admin/documents/{doc_id}/approve", dependencies=[Depends(require_admin)])
async def admin_approve_document(doc_id: str):
    await db.documents.update_one(
        {"id": doc_id},
        {"$set": {"status": DocumentStatus.APPROVED, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": "Document approved"}

@api_router.put("/admin/documents/{doc_id}/reject", dependencies=[Depends(require_admin)])
async def admin_reject_document(doc_id: str, reason: str = "Document invalid"):
    await db.documents.update_one(
        {"id": doc_id},
        {"$set": {"status": DocumentStatus.REJECTED, "rejection_reason": reason, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": "Document rejected"}

@api_router.get("/admin/payments", dependencies=[Depends(require_admin)])
async def admin_get_payments(status: Optional[str] = None, page: int = 1, limit: int = 50):
    query = {}
    if status:
        query["status"] = status
    
    skip = (page - 1) * limit
    payments = await db.payments.find(query, {"_id": 0}).skip(skip).limit(limit).to_list(limit)
    total = await db.payments.count_documents(query)
    
    # Calculate stats
    all_payments = await db.payments.find({}, {"_id": 0}).to_list(10000)
    total_revenue = sum(p["amount"] for p in all_payments if p["status"] == PaymentStatus.APPROVED)
    pending_amount = sum(p["amount"] for p in all_payments if p["status"] == PaymentStatus.PENDING)
    
    return {
        "payments": payments,
        "total": total,
        "page": page,
        "limit": limit,
        "stats": {
            "total_revenue": total_revenue,
            "pending_amount": pending_amount,
            "approved_count": len([p for p in all_payments if p["status"] == PaymentStatus.APPROVED]),
            "pending_count": len([p for p in all_payments if p["status"] == PaymentStatus.PENDING])
        }
    }

@api_router.get("/admin/stats", dependencies=[Depends(require_admin)])
async def admin_get_stats():
    total_users = await db.users.count_documents({})
    total_clients = await db.users.count_documents({"user_type": UserType.CLIENT})
    total_instructors = await db.users.count_documents({"user_type": {"$in": [UserType.INSTRUCTOR, UserType.INSTRUCTOR_PREMIUM]}})
    total_schools = await db.users.count_documents({"user_type": UserType.DRIVING_SCHOOL})
    blocked_users = await db.users.count_documents({"blocked": True})
    active_subscriptions = await db.users.count_documents({"subscription_active": True})
    
    payments = await db.payments.find({}, {"_id": 0}).to_list(10000)
    total_revenue = sum(p["amount"] for p in payments if p["status"] == PaymentStatus.APPROVED)
    
    pending_docs = await db.documents.count_documents({"status": DocumentStatus.PENDING})
    
    return {
        "users": {
            "total": total_users,
            "clients": total_clients,
            "instructors": total_instructors,
            "schools": total_schools,
            "blocked": blocked_users,
            "active_subscriptions": active_subscriptions
        },
        "revenue": {
            "total": total_revenue,
            "currency": "BRL"
        },
        "documents": {
            "pending_review": pending_docs
        }
    }

# ============ SEED DATA ============
@api_router.post("/seed")
async def seed_data():
    # Create default plans if not exist
    existing_plans = await db.plans.count_documents({})
    if existing_plans == 0:
        plans = [
            {
                "id": str(uuid.uuid4()),
                "name": "Plano Cliente",
                "description": "Acesso completo ao marketplace para encontrar instrutores e autoescolas",
                "price": 59.90,
                "duration_days": 30,
                "user_type": UserType.CLIENT,
                "features": ["Busca no mapa", "Filtros avançados", "Contato direto", "Avaliações"],
                "active": True,
                "created_at": datetime.now(timezone.utc).isoformat()
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Plano Instrutor",
                "description": "Apareça no mapa e receba contatos de alunos",
                "price": 299.00,
                "duration_days": 30,
                "user_type": UserType.INSTRUCTOR,
                "features": ["Perfil no mapa", "Receber contatos", "Gerenciar serviços", "Ver avaliações"],
                "active": True,
                "created_at": datetime.now(timezone.utc).isoformat()
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Plano Instrutor Premium",
                "description": "Destaque no mapa com prioridade de exibição",
                "price": 299.90,
                "duration_days": 30,
                "user_type": UserType.INSTRUCTOR_PREMIUM,
                "features": ["Destaque no mapa", "Prioridade de exibição", "Badge Premium", "Suporte prioritário"],
                "active": True,
                "created_at": datetime.now(timezone.utc).isoformat()
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Plano Autoescola",
                "description": "Presença completa no marketplace para sua autoescola",
                "price": 500.00,
                "duration_days": 30,
                "user_type": UserType.DRIVING_SCHOOL,
                "features": ["Perfil empresarial", "Múltiplos instrutores", "Dashboard completo", "Suporte dedicado"],
                "active": True,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
        ]
        await db.plans.insert_many(plans)
    
    return {"message": "Seed data created"}

# ============ ROOT ============
@api_router.get("/")
async def root():
    return {"message": "CNH FÁCIL API", "version": "1.0.0"}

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
