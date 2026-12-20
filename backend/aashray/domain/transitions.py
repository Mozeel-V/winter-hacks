TRANSITIONS = {
    "ACCEPT": ("HELD", "ACCEPTED"),
    "DEPART": ("ACCEPTED", "EN_ROUTE"),
    "PICKUP": ("EN_ROUTE", "PICKED_UP"),
    "ARRIVE": ("PICKED_UP", "ARRIVED"),
}
TERMINAL = {"ARRIVED", "CANCELLED"}


def can_transition(state, action):
    if action == "CANCEL":
        return state in {"HELD", "ACCEPTED", "EN_ROUTE"}
    if action in {"ESCALATE", "CLEAR_ATTENTION"}:
        return state not in TERMINAL
    return action in TRANSITIONS and TRANSITIONS[action][0] == state
