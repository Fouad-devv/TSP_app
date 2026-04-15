from pydantic import BaseModel, Field
from typing import List, Optional, Dict
from enum import Enum


class SolverStatus(str, Enum):
    OPTIMAL = "OPTIMAL"
    FEASIBLE = "FEASIBLE"
    INFEASIBLE = "INFEASIBLE"
    ERROR = "ERROR"


class VehicleType(str, Enum):
    CAMION = "camion"
    QUATRE_QUATRE = "4x4"
    HELICOPTERE = "helicoptere"


class VilleInput(BaseModel):
    id: str
    nom: str
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    priority: int = Field(default=5, ge=1, le=10)
    demand: int = Field(default=0, ge=0)
    accessibility: float = Field(default=1.0, ge=0.0, le=1.0)
    aid_type: str = Field(default="general")


class VehicleInput(BaseModel):
    id: str
    vehicle_type: VehicleType = VehicleType.CAMION
    capacity: int = Field(default=10000, ge=1)
    shift_start: int = Field(default=0, ge=0, le=1439)   # A_k: minutes from midnight
    shift_end: int = Field(default=1440, ge=1, le=1440)  # B_k: minutes from midnight
    depot_id: Optional[str] = None


class BlockedArc(BaseModel):
    from_id: str
    to_id: str
    bidirectional: bool = True


class SolveRequest(BaseModel):
    villes: List[VilleInput] = Field(..., min_length=2)
    vehicles: List[VehicleInput] = Field(..., min_length=1)
    depot_ids: Optional[List[str]] = None
    time_windows: Dict[str, List[int]] = Field(default_factory=dict)
    w1: float = Field(default=1.0, gt=0, description="Distance weight")
    w2: float = Field(default=10.0, gt=0, description="Urgency/tardiness weight")
    w3: float = Field(default=25.0, gt=0, description="Makespan weight — penalises the time until the last vehicle finishes, forcing parallelism")
    time_limit_seconds: int = Field(default=30, ge=5, le=600)
    blocked_arcs: List[BlockedArc] = Field(default_factory=list)

    def get_depot_ids(self) -> List[str]:
        if self.depot_ids:
            return self.depot_ids
        return [self.villes[0].id]


class RouteResult(BaseModel):
    vehicle_id: str
    vehicle_type: str
    depot: str
    stops: List[str]
    coords: List[List[float]]
    distance_km: float
    duration_min: float
    total_demand: int
    tardiness_penalty: float


class SolveResponse(BaseModel):
    status: str
    routes: List[RouteResult]
    total_distance_km: float
    objective_score: float
    solver_status: SolverStatus
    error: Optional[str] = None
    computation_time_ms: Optional[int] = None
    num_vehicles_used: Optional[int] = None
    makespan_min: Optional[float] = None   # duration of the longest route
