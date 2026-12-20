from aashray.errors import AppError
from aashray.ingestion.dusib import parse


def report(
    rows,
    dates=("18/12/2026", "19/12/2026"),
    second_header=None,
):
    date_headers = "".join(f'<th colspan="2">{d}</th>' for d in dates)
    if second_header is None:
        second_header = "".join("<th>Day</th><th>Night</th>" for _ in dates)
    return f"""<html><body>
<p>Report Last Updated on Friday, 19 December, 2026 at 6:30:00 pm</p>
<table>
<tr><th>S.No.</th><th>NS Code</th><th>Location of Shelter Homes</th>
<th>Capacity</th>{date_headers}</tr>
<tr>{second_header}</tr>
{rows}
</table></body></html>"""


def row(
    serial="1",
    code="001",
    location="<a>Fictional place</a>",
    capacity="20",
    values=("0", "NA", "4", "5"),
):
    cells = "".join(f"<td>{v}</td>" for v in values)
    return (
        f"<tr><td>{serial}</td><td>{code}</td><td>{location}</td>"
        f"<td>{capacity}</td>{cells}</tr>"
    )


def test_parse_rows_diagnostics_and_provenance():
    rows = (
        '<tr><td colspan="8">RCC</td></tr>'
        + row(
            location=(
                "<a>Fictional place</a>"
                "<table><tr><td>Private fake contact</td></tr></table>"
                '<a href="ns-detail.php?nsid=1">View more details</a>'
            ),
            capacity="1,200",
        )
        + row(
            serial="2",
            code="002A-1",
            location=(
                "Second fictional place"
                "<table><tr><td>Another fake contact</td></tr></table>"
            ),
            capacity="NA",
            values=("1", "NA", "NA", "NA"),
        )
        + "<tr><td>3</td><td>003</td></tr>"
    )
    data = parse(report(rows), fetched=None)
    assert data["diagnostics"] == {"rows": 2, "skipped": 1}
    assert data["sourceUpdatedAt"] == "2026-12-19T13:00:00Z"
    first, second = data["items"]
    assert first["shelterId"] == "dusib:001"
    assert first["nsCode"] == "001"
    assert first["name"] == "Fictional place"
    assert first["type"] == "RCC"
    assert first["capacity"] == 1200
    assert first["detailUrl"] == (
        "https://www.delhishelterboard.in/occupancy-report/ns-detail.php?nsid=1"
    )
    assert first["observations"] == [
        {"date": "2026-12-18", "day": 0, "night": None},
        {"date": "2026-12-19", "day": 4, "night": 5},
    ]
    assert first["latestNightDate"] == "2026-12-19"
    assert first["latestNightOccupancy"] == 5
    assert "Private fake contact" not in str(data)
    assert second["nsCode"] == "002A-1"
    assert second["name"] == "Second fictional place"
    assert second["capacity"] is None
    assert second["latestNightDate"] is None
    assert second["latestNightOccupancy"] is None
    assert second["detailUrl"] is None
    assert "Another fake contact" not in str(data)


def test_latest_night_can_precede_newest_date():
    data = parse(report(row(values=("1", "5", "3", "NA"))))
    item = data["items"][0]
    assert item["latestNightDate"] == "2026-12-18"
    assert item["latestNightOccupancy"] == 5


def test_external_detail_link_is_discarded():
    location = (
        "<a>Fictional place</a>"
        '<a href="https://evil.example/details">View more details</a>'
    )
    data = parse(report(row(location=location)))
    assert data["items"][0]["detailUrl"] is None


def test_schema_drift_cases():
    cases = [
        "<html><body>No report table</body></html>",
        report(row(), dates=("32/12/2026",)),
        report(row(values=("0", "1")), second_header="<th>Day</th>"),
        report(row() + row()),
        report('<tr><td colspan="8">RCC</td></tr>', dates=("18/12/2026",)),
    ]
    for html in cases:
        try:
            parse(html)
        except AppError as exc:
            assert exc.code == "SCHEMA_DRIFT"
            assert exc.status == 503
        else:
            raise AssertionError("Expected SCHEMA_DRIFT")
