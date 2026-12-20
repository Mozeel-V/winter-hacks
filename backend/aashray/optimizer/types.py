from dataclasses import dataclass


@dataclass
class PlanningInput:
    requests: list
    intakes: list
    catalog: list
    volunteers: list
    slots: list
    missions: list
    forecast: dict
    asOf: object
