from pydantic import BaseModel
from typing import List, Optional
from datetime import date

class DMParamItem(BaseModel):
    parameter: str
    value: Optional[float] = None
    location: Optional[str] = None  
    remarks: Optional[str] = None


class DMEntryCreate(BaseModel):
    # Core
    date: date
    time: str
    module: str

    # Sample number (auto or manual)
    sample_no: Optional[str] = None

    # Shift - NEW FIELD
    shift: Optional[str] = None

    # Location / hierarchy
    plant: Optional[str] = None
    broad_area: Optional[str] = None
    main_area: Optional[str] = None
    main_collection_area: Optional[str] = None
    exact_collection_area: Optional[str] = None
    location: Optional[str] = None

    # Optional grouping
    category: Optional[str] = None

    # Actual data
    entries: List[DMParamItem]