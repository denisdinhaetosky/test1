from fastapi import FastAPI

app = FastAPI(title="Raster Viewer")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
