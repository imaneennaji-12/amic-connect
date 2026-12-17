from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import time


class ProgramItemBase(BaseModel):
    start_time: Optional[time] = None
    title: str
    description: Optional[str] = None
    duration: Optional[str] = None
    display_order: int = 0


class ProgramItemCreate(ProgramItemBase):
    pass


class ProgramItemOut(ProgramItemBase):
    model_config = ConfigDict(from_attributes=True)
    id: int