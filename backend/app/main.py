from fastapi import FastAPI

from app.api.errors import install_error_handlers
from app.api.routes import router

app = FastAPI(title="Cukup API", version="0.1.0")
install_error_handlers(app)
app.include_router(router)


@app.get("/health")
def health() -> dict[str, str]:
    """Liveness check. Returns {"status": "ok"}."""
    return {"status": "ok"}
