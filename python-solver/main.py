import logging
import os

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from solver.models import SolveRequest, SolveResponse
from solver.tsp_solver import solve_mdvrptw

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(
    title="TSP-HUMANITAIRE Solver",
    description="OR-Tools MDVRPTW-HF — Logistique humanitaire Maroc (couverture nationale)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_handler(request: Request, exc: Exception):
    logger.error("Unhandled: %s", exc, exc_info=True)
    return JSONResponse(status_code=500, content={"detail": str(exc)})


@app.get("/health")
async def health():
    return {"status": "ok", "service": "tsp-solver"}


@app.post("/solve", response_model=SolveResponse)
async def solve(request: SolveRequest):
    """Résoudre un problème MDVRPTW-HF."""
    if len(request.villes) < 2:
        raise HTTPException(400, "Au moins 2 villes requises.")

    ville_ids = {v.id for v in request.villes}
    for did in request.get_depot_ids():
        if did not in ville_ids:
            raise HTTPException(400, f"depot_id '{did}' introuvable dans la liste des villes.")

    try:
        return solve_mdvrptw(request)
    except MemoryError:
        raise HTTPException(507, "Mémoire insuffisante pour ce problème.")
    except Exception as exc:
        logger.error("Solver error: %s", exc, exc_info=True)
        raise HTTPException(500, str(exc))


if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False, workers=1)
