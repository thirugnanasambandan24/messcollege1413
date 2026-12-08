from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routes import auth, bookings, dashboards, hostels, menus, notifications, reports, students, verification

settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Production API for College Hostel Mess Food Booking and QR Verification System",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(students.router)
app.include_router(hostels.router)
app.include_router(menus.router)
app.include_router(bookings.router)
app.include_router(verification.router)
app.include_router(dashboards.router)
app.include_router(notifications.router)
app.include_router(reports.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "healthy", "service": settings.APP_NAME}
