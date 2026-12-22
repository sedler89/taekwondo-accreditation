#!/usr/bin/env python3
"""Initialize database tables from models (alternative to Alembic migrations)."""
import os
import sys

# Add backend to path
sys.path.insert(0, '/app')

from app.database import engine, Base
from app.models import *

print("Creating all database tables from models...")

try:
    Base.metadata.create_all(bind=engine)
    print("✓ Database tables created successfully!")
except Exception as e:
    print(f"✗ Error creating tables: {e}")
    sys.exit(1)
