from sqlalchemy import Column, String, DateTime, Table
from sqlalchemy.dialects.postgresql import UUID, ENUM
from sqlalchemy.sql import func
import enum
from database import Base

# Define auth.users table for SQLAlchemy to reference
# This uses Base.metadata so SQLAlchemy can resolve foreign keys
# but won't be managed by Alembic (due to include_object filter in env.py)
auth_users = Table(
    'users',
    Base.metadata,
    Column('id', UUID(as_uuid=True), primary_key=True),
    schema='auth',
    keep_existing=True  # Don't try to create if it exists
)

class UserRole(str, enum.Enum):
    """User roles for the application"""
    USER = "user"
    ADMIN = "admin"
    MODERATOR = "moderator"

class Profile(Base):
    """
    Application-specific profile table linked to Supabase Auth users.
    
    This table references auth.users(id) as a foreign key and stores
    only app-specific metadata (e.g. username, role, bio).
    """
    __tablename__ = "profiles"
    __table_args__ = {"schema": "public"}
    
    # Foreign key back to auth.users
    user_id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        nullable=False,
    )
    
    # App-specific fields
    username = Column(String(50), unique=True, nullable=False, index=True)
    display_name = Column(String(100), nullable=True)
    role = Column(
        ENUM(UserRole, name="user_role", create_type=False),
        nullable=False,
        server_default="user"
    )
    bio = Column(String(500), nullable=True)
    
    # Timestamps
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now()
    )
    
    def __repr__(self):
        return f"<Profile(user_id={self.user_id}, username={self.username}, role={self.role})>"