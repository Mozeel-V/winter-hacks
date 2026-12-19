from enum import StrEnum


class Role(StrEnum):
    COORDINATOR = "COORDINATOR"
    VOLUNTEER = "VOLUNTEER"
    OPERATOR = "OPERATOR"


class CaseState(StrEnum):
    REPORTED = "REPORTED"
    VERIFIED = "VERIFIED"
    ASSIGNED = "ASSIGNED"
    IN_TRANSIT = "IN_TRANSIT"
    RESOLVED = "RESOLVED"
    CLOSED = "CLOSED"


class MissionState(StrEnum):
    HELD = "HELD"
    ACCEPTED = "ACCEPTED"
    EN_ROUTE = "EN_ROUTE"
    PICKED_UP = "PICKED_UP"
    ARRIVED = "ARRIVED"
    CANCELLED = "CANCELLED"


class DataMode(StrEnum):
    DEMO = "DEMO"
