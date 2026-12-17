from pydantic import BaseModel, ConfigDict
from typing import Optional


class SpeakerBase(BaseModel):
    full_name: str
    title: Optional[str] = None
    organization: Optional[str] = None
    bio: Optional[str] = None
    photo: Optional[str] = None
    display_order: int = 0


class SpeakerCreate(SpeakerBase):
    pass


class SpeakerOut(SpeakerBase):
    model_config = ConfigDict(from_attributes=True)

    id: int