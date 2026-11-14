from fastapi import FastAPI

app = FastAPI(title="Cukup API", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    """Liveness check. Returns {"status": "ok"}."""
    return {"status": "ok"}
