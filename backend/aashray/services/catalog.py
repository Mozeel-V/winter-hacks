PUBLIC = {
    "shelterId",
    "nsCode",
    "name",
    "address",
    "type",
    "district",
    "status",
    "purpose",
    "capacity",
    "observations",
    "latestNightDate",
    "latestNightOccupancy",
    "sourceUrl",
    "detailUrl",
    "sourceKind",
    "retrievedAt",
    "coordinates",
}


def public_catalog(data):
    return {
        **{
            k: data.get(k)
            for k in ("sourceKind", "sourceUpdatedAt", "retrievedAt", "sourceUrl")
        },
        "items": [{k: v for k, v in s.items() if k in PUBLIC} for s in data["items"]],
    }
