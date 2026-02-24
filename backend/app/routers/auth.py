from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID
import os

from database import Base
from db_models import Profile, UserRole

# Initialize router
router = APIRouter(prefix="/auth", tags=["authentication"])
security = HTTPBearer()

# Supabase setup (adjust import based on your project structure)
try:
    from supabase import create_client, Client
    SUPABASE_URL = os.getenv("SUPABASE_URL")
    SUPABASE_KEY = os.getenv("SUPABASE_ANON_KEY")  # or SERVICE_ROLE_KEY for admin operations
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
except Exception as e:
    print(f"Warning: Supabase client not initialized: {e}")
    supabase = None


# ============================================================================
# Pydantic Schemas
# ============================================================================

class ProfileCreate(BaseModel):
    """Schema for creating a new profile"""
    username: str = Field(..., min_length=3, max_length=50, pattern="^[a-zA-Z0-9_-]+$")
    display_name: Optional[str] = Field(None, max_length=100)
    bio: Optional[str] = Field(None, max_length=500)

class ProfileUpdate(BaseModel):
    """Schema for updating profile"""
    username: Optional[str] = Field(None, min_length=3, max_length=50, pattern="^[a-zA-Z0-9_-]+$")
    display_name: Optional[str] = Field(None, max_length=100)
    bio: Optional[str] = Field(None, max_length=500)

class ProfileResponse(BaseModel):
    """Schema for profile response"""
    user_id: UUID
    username: str
    display_name: Optional[str]
    role: UserRole
    bio: Optional[str]
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True

class RoleUpdate(BaseModel):
    """Schema for updating user role (admin only)"""
    role: UserRole


# ============================================================================
# Dependency: Get Current User
# ============================================================================

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(Base)
) -> Profile:
    """
    Verify JWT token with Supabase and return the user's profile.
    """
    if not supabase:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Authentication service not configured"
        )
    
    try:
        # Verify token with Supabase
        auth_response = supabase.auth.get_user(credentials.credentials)
        
        if not auth_response or not auth_response.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        # Get profile from database
        profile = db.query(Profile).filter(
            Profile.user_id == auth_response.user.id
        ).first()
        
        if not profile:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile not found. Please create a profile first."
            )
        
        return profile
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Could not validate credentials: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_current_admin(
    current_user: Profile = Depends(get_current_user)
) -> Profile:
    """
    Verify that the current user is an admin.
    """
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions. Admin access required."
        )
    return current_user


# ============================================================================
# Profile Management Endpoints
# ============================================================================

@router.post("/profile", response_model=ProfileResponse, status_code=status.HTTP_201_CREATED)
async def create_profile(
    profile_data: ProfileCreate,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(Base)
):
    """
    Create a new profile for the authenticated user.
    
    This endpoint is useful if the auto-creation trigger didn't run,
    or if you want users to manually set up their profile.
    """
    if not supabase:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Authentication service not configured"
        )
    
    try:
        # Verify token
        auth_response = supabase.auth.get_user(credentials.credentials)
        if not auth_response or not auth_response.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )
        
        user_id = auth_response.user.id
        
        # Check if profile already exists
        existing_profile = db.query(Profile).filter(Profile.user_id == user_id).first()
        if existing_profile:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Profile already exists for this user"
            )
        
        # Create new profile
        new_profile = Profile(
            user_id=user_id,
            username=profile_data.username,
            display_name=profile_data.display_name,
            bio=profile_data.bio,
            role=UserRole.USER
        )
        
        db.add(new_profile)
        db.commit()
        db.refresh(new_profile)
        
        return new_profile
        
    except IntegrityError as e:
        db.rollback()
        if "unique" in str(e).lower() and "username" in str(e).lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username already taken"
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Database integrity error: {str(e)}"
        )
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create profile: {str(e)}"
        )


@router.get("/profile/me", response_model=ProfileResponse)
async def get_my_profile(current_user: Profile = Depends(get_current_user)):
    """
    Get the current user's profile.
    """
    return current_user


@router.get("/profile/{user_id}", response_model=ProfileResponse)
async def get_profile_by_id(
    user_id: UUID,
    db: Session = Depends(Base)
):
    """
    Get a profile by user ID (public endpoint).
    """
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found"
        )
    return profile


@router.get("/profile/username/{username}", response_model=ProfileResponse)
async def get_profile_by_username(
    username: str,
    db: Session = Depends(Base)
):
    """
    Get a profile by username (public endpoint).
    """
    profile = db.query(Profile).filter(Profile.username == username).first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found"
        )
    return profile


@router.put("/profile/me", response_model=ProfileResponse)
async def update_my_profile(
    profile_data: ProfileUpdate,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(Base)
):
    """
    Update the current user's profile.
    """
    try:
        # Update fields if provided
        if profile_data.username is not None:
            current_user.username = profile_data.username
        if profile_data.display_name is not None:
            current_user.display_name = profile_data.display_name
        if profile_data.bio is not None:
            current_user.bio = profile_data.bio
        
        db.commit()
        db.refresh(current_user)
        
        return current_user
        
    except IntegrityError as e:
        db.rollback()
        if "unique" in str(e).lower() and "username" in str(e).lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username already taken"
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Database integrity error: {str(e)}"
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update profile: {str(e)}"
        )


@router.delete("/profile/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_profile(
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(Base)
):
    """
    Delete the current user's profile.
    
    Note: This only deletes the profile, not the auth.users record.
    The profile will be deleted automatically if the auth user is deleted (CASCADE).
    """
    try:
        db.delete(current_user)
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete profile: {str(e)}"
        )


# ============================================================================
# Admin Endpoints
# ============================================================================

@router.put("/profile/{user_id}/role", response_model=ProfileResponse)
async def update_user_role(
    user_id: UUID,
    role_data: RoleUpdate,
    admin_user: Profile = Depends(get_current_admin),
    db: Session = Depends(Base)
):
    """
    Update a user's role (admin only).
    """
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found"
        )
    
    profile.role = role_data.role
    db.commit()
    db.refresh(profile)
    
    return profile


@router.delete("/profile/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_profile(
    user_id: UUID,
    admin_user: Profile = Depends(get_current_admin),
    db: Session = Depends(Base)
):
    """
    Delete a user's profile (admin only).
    """
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found"
        )
    
    db.delete(profile)
    db.commit()


@router.get("/profiles", response_model=list[ProfileResponse])
async def list_all_profiles(
    skip: int = 0,
    limit: int = 100,
    admin_user: Profile = Depends(get_current_admin),
    db: Session = Depends(Base)
):
    """
    List all profiles (admin only).
    """
    profiles = db.query(Profile).offset(skip).limit(limit).all()
    return profiles


# ============================================================================
# Health Check / Test Endpoint
# ============================================================================

@router.get("/health")
async def health_check(db: Session = Depends(Base)):
    """
    Health check endpoint to verify database connectivity.
    """
    try:
        # Try to query the database
        db.execute("SELECT 1")
        return {
            "status": "healthy",
            "database": "connected",
            "supabase": "configured" if supabase else "not configured"
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database connection failed: {str(e)}"
        )