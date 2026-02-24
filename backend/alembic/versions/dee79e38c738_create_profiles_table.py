"""create profiles table

Revision ID: 001_create_profiles
Revises: 
Create Date: 2025-10-03

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '001_create_profiles'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create enum type for user roles
    op.execute("CREATE TYPE user_role AS ENUM ('user', 'admin', 'moderator')")
    
    # Create profiles table
    op.create_table(
        'profiles',
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('username', sa.String(length=50), nullable=False),
        sa.Column('display_name', sa.String(length=100), nullable=True),
        sa.Column('role', postgresql.ENUM('user', 'admin', 'moderator', name='user_role', create_type=False), 
                  nullable=False, server_default='user'),
        sa.Column('bio', sa.String(length=500), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('user_id'),
        schema='public'
    )
    
    # Add foreign key constraint to auth.users
    op.execute("""
        ALTER TABLE public.profiles 
        ADD CONSTRAINT fk_profiles_auth_users_id 
        FOREIGN KEY (user_id) 
        REFERENCES auth.users(id) 
        ON DELETE CASCADE
    """)
    
    # Create unique index on username
    op.create_index('ix_profiles_username', 'profiles', ['username'], unique=True, schema='public')
    
    # Create trigger function to automatically update updated_at
    op.execute("""
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = NOW();
            RETURN NEW;
        END;
        $$ language 'plpgsql';
    """)
    
    # Create trigger to update updated_at on row updates
    op.execute("""
        CREATE TRIGGER update_profiles_updated_at
        BEFORE UPDATE ON public.profiles
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
    """)
    
    # Optional: Create trigger to auto-create profile when auth user is created
    op.execute("""
        CREATE OR REPLACE FUNCTION public.handle_new_user()
        RETURNS TRIGGER AS $$
        BEGIN
            INSERT INTO public.profiles (user_id, username, role)
            VALUES (
                NEW.id,
                COALESCE(NEW.raw_user_meta_data->>'username', 'user_' || substr(NEW.id::text, 1, 8)),
                'user'
            );
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql SECURITY DEFINER;
    """)
    
    op.execute("""
        CREATE TRIGGER on_auth_user_created
        AFTER INSERT ON auth.users
        FOR EACH ROW
        EXECUTE FUNCTION public.handle_new_user();
    """)


def downgrade() -> None:
    # Drop triggers
    op.execute("DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;")
    op.execute("DROP FUNCTION IF EXISTS public.handle_new_user();")
    op.execute("DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;")
    op.execute("DROP FUNCTION IF EXISTS update_updated_at_column();")
    
    # Drop index
    op.drop_index('ix_profiles_username', table_name='profiles', schema='public')
    
    # Drop foreign key constraint
    op.execute("ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS fk_profiles_auth_users_id;")
    
    # Drop table
    op.drop_table('profiles', schema='public')
    
    # Drop enum type
    op.execute("DROP TYPE IF EXISTS user_role;")