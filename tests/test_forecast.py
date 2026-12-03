"""The price forecast: reading a price sensor's forecast, pricing the coming slots, and the sensors' attributes."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from datetime import date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.utility_cost_tracker.const import DOMAIN
from custom_components.utility_cost_tracker.forecast import TODAY, TOMORROW, Slot, _price_at, forecast, known_prices, slots_of
from custom_components.utility_cost_tracker.tariff import (
    KIND_CONSTANT,
    KIND_SENSOR,
    TIME_OTHER,
    TIME_WINDOW,
    Element,
    Item,
    Ledger,
    Site,
    Window,
)

from .conftest import METER, SPOT

TZ = ZoneInfo("Europe/Helsinki")
CET = ZoneInfo("Europe/Oslo")

pytestmark = pytest.mark.usefixtures("helsinki", "entity_registry_enabled_by_default")


def at(*args: int, tz: ZoneInfo = TZ) -> datetime:
    return datetime(*args, tzinfo=tz)


def quarters(start: datetime, prices: list[float]) -> list[Slot]:
    return [Slot(start + timedelta(minutes=15 * i), start + timedelta(minutes=15 * (i + 1)), price) for i, price in enumerate(prices)]


# A made-up site priced in cents: a spot price in EUR/kWh times 100, a margin, and day and night transfer, all taxed.
SITE = Site(
    consumption_entity=METER,
    periods=("day",),
    scale=0.01,
    elements=(Element("energy", 25.5), Element("transfer", 25.5)),
    items=(
        Item("spot", "energy", KIND_SENSOR, price_entity=SPOT, multiplier=100),
        Item("margin", "energy", KIND_CONSTANT, price=0.5),
        Item("day", "transfer", KIND_CONSTANT, price=4.0, timing=TIME_WINDOW, window=Window(time(7), time(22))),
        Item("night", "transfer", KIND_CONSTANT, price=2.0, timing=TIME_OTHER),
    ),
)


def coming(ledger: Ledger, spot: dict[str, list[Slot]], scale: float, today: date) -> dict[str, dict[str, list[dict[str, Any]]]]:
    keys = [element.element_id for element in ledger.site.elements] + ["total"]
    return forecast(known_prices(ledger, spot, scale, TZ), keys, today)


def energy(spot: float) -> float:
    return (spot * 100 + 0.5) * 1.255


def test_a_pair_of_lists_with_iso_times_and_no_ends() -> None:
    slots = slots_of(
        {
            "prices_today": [{"time": "2026-12-02 23:00:00+02:00", "price": 0.1}, {"time": "2026-12-02 23:15:00+02:00", "price": 0.2}],
            "prices_tomorrow": [{"time": "2026-12-03 00:00:00+02:00", "price": 0.3}],
        }
    )
    assert slots == [
        Slot(at(2026, 12, 2, 23), at(2026, 12, 2, 23, 15), 0.1),
        # Without an end a slot lasts until the next one, and the last as long as the one before it.
        Slot(at(2026, 12, 2, 23, 15), at(2026, 12, 3), 0.2),
        Slot(at(2026, 12, 3), at(2026, 12, 3, 0, 45), 0.3),
    ]


def test_lists_with_datetimes_and_ends() -> None:
    raw = [{"start": at(2026, 12, 2, 10), "end": at(2026, 12, 2, 11), "value": 0.07}]
    assert slots_of({"raw_today": raw, "raw_tomorrow": []}) == [Slot(at(2026, 12, 2, 10), at(2026, 12, 2, 11), 0.07)]


def test_one_list_for_both_days() -> None:
    data = [
        {"start_time": "2026-12-02T10:00:00+00:00", "electricity_price": 5},
        {"start_time": "2026-12-02T11:00:00+00:00", "electricity_price": 6},
    ]
    assert [slot.price for slot in slots_of({"data": data}) or []] == [5.0, 6.0]


@pytest.mark.parametrize(
    "attributes",
    [
        {"unit_of_measurement": "EUR/kWh"},
        {"prices_today": [{"when": "2026-12-02T10:00:00+00:00", "price": 1}]},
        # A time without its offset can't be placed.
        {"prices_today": [{"time": "2026-12-02T10:00:00", "price": 1}]},
        {"prices_today": [{"time": "2026-12-02T10:00:00+00:00", "price": "cheap"}]},
    ],
)
def test_attributes_with_no_forecast(attributes: dict[str, Any]) -> None:
    assert slots_of(attributes) is None


def test_the_coming_slots_priced_with_the_sites_items() -> None:
    spot = {SPOT: quarters(at(2026, 12, 2, 21, 30), [0.10, 0.20, 0.30, 0.40, 0.50, 0.60])}
    result = coming(Ledger(SITE), spot, 100, date(2026, 12, 2))

    # All of today is in, the slots that have ended too.
    times = [slot["time"] for slot in result["total"][TODAY]]
    assert times == [
        *[at(2026, 12, 2, 21, m).isoformat() for m in (30, 45)],
        *[at(2026, 12, 2, 22, m).isoformat() for m in (0, 15, 30, 45)],
    ]
    assert result["energy"][TODAY][1]["price"] == pytest.approx(energy(0.20))
    # Day transfer until 22, night transfer from then on.
    assert [slot["price"] for slot in result["transfer"][TODAY]] == pytest.approx([4.0 * 1.255] * 2 + [2.0 * 1.255] * 4)
    assert result["total"][TODAY][2]["price"] == pytest.approx(energy(0.30) + 2.0 * 1.255)
    assert result["total"][TOMORROW] == []


def test_a_moments_price_at_the_ends_of_slots_and_in_a_gap() -> None:
    slots = [*quarters(at(2026, 11, 27, 10), [1.0, 2.0]), *quarters(at(2026, 11, 27, 11), [3.0])]
    prices = {(10, 0): 1.0, (10, 14): 1.0, (10, 15): 2.0, (10, 30): None, (10, 59): None, (11, 0): 3.0, (11, 15): None, (9, 59): None}
    assert {clock: _price_at(slots, at(2026, 11, 27, *clock)) for clock in prices} == prices
    assert _price_at([], at(2026, 11, 27, 10)) is None


def test_a_source_in_another_zone_is_priced_by_local_time() -> None:
    # 06:00 in Oslo is 07:00 in Helsinki, when the day transfer starts.
    spot = {SPOT: quarters(at(2026, 12, 3, 5, 45, tz=CET), [0.1, 0.1])}
    result = coming(Ledger(SITE), spot, 100, date(2026, 12, 2))
    assert [slot["time"] for slot in result["transfer"][TOMORROW]] == [at(2026, 12, 3, 6, 45).isoformat(), at(2026, 12, 3, 7).isoformat()]
    assert [slot["price"] for slot in result["transfer"][TOMORROW]] == pytest.approx([2.0 * 1.255, 4.0 * 1.255])


def test_the_days_split_at_local_midnight_and_the_forecast_ends_with_the_spot_price() -> None:
    spot = {SPOT: quarters(at(2026, 12, 2, 23, 30), [0.1] * 4)}
    result = coming(Ledger(SITE), spot, 100, date(2026, 12, 2))
    assert len(result["total"][TODAY]) == 2
    assert len(result["total"][TOMORROW]) == 2


def test_no_forecast_without_a_sensors_forecast() -> None:
    result = coming(Ledger(SITE), {}, 100, date(2026, 12, 2))
    assert result["total"] == {TODAY: [], TOMORROW: []}


def test_a_forecast_ends_where_any_price_sensors_does() -> None:
    other = "sensor.other_spot"
    site = Site(
        consumption_entity=METER,
        periods=("day",),
        elements=(Element("energy", 0),),
        items=(Item("a", "energy", KIND_SENSOR, price_entity=SPOT), Item("b", "energy", KIND_SENSOR, price_entity=other)),
    )
    start = at(2026, 12, 2, 12)
    spot = {SPOT: quarters(start, [1, 1, 1]), other: quarters(start, [2])}
    result = coming(Ledger(site), spot, 1, date(2026, 12, 2))
    assert [slot["price"] for slot in result["total"][TODAY]] == [3]


def test_a_price_sensor_without_the_past_hours_doesnt_end_the_forecast() -> None:
    other = "sensor.other_spot"
    site = Site(
        consumption_entity=METER,
        periods=("day",),
        elements=(Element("energy", 0),),
        items=(Item("a", "energy", KIND_SENSOR, price_entity=SPOT), Item("b", "energy", KIND_SENSOR, price_entity=other)),
    )
    start = at(2026, 12, 2, 12)
    spot = {SPOT: quarters(start, [1, 1]), other: quarters(start + timedelta(minutes=15), [2])}
    result = coming(Ledger(site), spot, 1, date(2026, 12, 2))
    assert [slot["time"] for slot in result["total"][TODAY]] == [(start + timedelta(minutes=15)).isoformat()]


def test_the_forecast_leaves_the_last_known_sensor_price_alone() -> None:
    ledger = Ledger(SITE)
    assert ledger.current_prices(at(2026, 12, 2, 12), lambda item: 0.1)["energy"] == pytest.approx(energy(0.1) / 100)
    coming(ledger, {SPOT: quarters(at(2026, 12, 2, 12), [0.9])}, 100, date(2026, 12, 2))
    # While the sensor has no price, the last one it gave is still the one counted.
    assert ledger.current_prices(at(2026, 12, 2, 12), lambda item: None)["energy"] == pytest.approx(energy(0.1) / 100)


async def setup(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    hass.states.async_set(METER, "1000", {"unit_of_measurement": "kWh"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


def site_price(hass: HomeAssistant, entry: MockConfigEntry) -> dict[str, Any]:
    entity_id = er.async_get(hass).async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_price")
    assert entity_id
    state = hass.states.get(entity_id)
    assert state
    return dict(state.attributes)


async def test_the_price_sensors_forecast_from_the_spot_sensors_attributes(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(at(2026, 12, 2, 12, 5))
    today = [{"time": at(2026, 12, 2, 12, m).isoformat(), "price": 0.1} for m in (0, 15, 30, 45)]
    hass.states.async_set(SPOT, "0.1", {"prices_today": today, "prices_tomorrow": []})
    await setup(hass, entry)

    attributes = site_price(hass, entry)
    assert [slot["time"] for slot in attributes[TODAY]] == [slot["time"] for slot in today]
    assert attributes[TODAY][0]["price"] == pytest.approx(energy(0.1) + 4.0 * 1.255)
    assert attributes[TOMORROW] == []

    # Tomorrow's prices arrive as a change of the attributes alone.
    tomorrow = [{"time": at(2026, 12, 3, 0).isoformat(), "price": 0.2}]
    hass.states.async_set(SPOT, "0.1", {"prices_today": today, "prices_tomorrow": tomorrow})
    await hass.async_block_till_done()
    assert site_price(hass, entry)[TOMORROW][0]["price"] == pytest.approx(energy(0.2) + 2.0 * 1.255)


async def test_no_forecast_attributes_without_a_forecast(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    hass.states.async_set(SPOT, "0.1")
    await setup(hass, entry)
    assert TODAY not in site_price(hass, entry)


async def test_a_sensor_that_stops_giving_a_forecast_has_none(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(at(2026, 12, 2, 12, 5))
    today = [{"time": at(2026, 12, 2, 12, m).isoformat(), "price": 0.1} for m in (0, 15)]
    hass.states.async_set(SPOT, "0.1", {"prices_today": today})
    await setup(hass, entry)
    assert site_price(hass, entry)[TODAY]
    hass.states.async_set(SPOT, "0.1")
    await hass.async_block_till_done()
    assert TODAY not in site_price(hass, entry)


def nord_pool_day(day: str, price: float = 100.0) -> list[dict[str, Any]]:
    """A day of Nord Pool's prices in EUR/MWh, as its action answers, by the hour in Oslo time."""
    start = datetime.combine(date.fromisoformat(day), time(), CET)
    return [
        {"start": (start + timedelta(hours=h)).isoformat(), "end": (start + timedelta(hours=h + 1)).isoformat(), "price": price}
        for h in range(24)
    ]


async def nord_pool(hass: HomeAssistant, tomorrow_out: bool, answer: Callable[[ServiceCall], Awaitable[dict[str, Any]]]) -> tuple[str, str]:
    """Core Nord Pool for area FI with SPOT as its price sensor. Returns its entry id and its Tomorrow price available
    sensor."""
    nordpool = MockConfigEntry(domain="nordpool")
    nordpool.add_to_hass(hass)
    registry = er.async_get(hass)
    registry.async_get_or_create("sensor", "nordpool", "FI-current_price", suggested_object_id="spot_price", config_entry=nordpool)
    available = registry.async_get_or_create(
        "binary_sensor", "nordpool", "FI-tomorrow_price_available", suggested_object_id="tomorrow", config_entry=nordpool
    ).entity_id
    hass.states.async_set(available, "on" if tomorrow_out else "off")
    hass.states.async_set(SPOT, "0.1")
    hass.services.async_register("nordpool", "get_prices_for_date", answer, supports_response=SupportsResponse.ONLY)
    return nordpool.entry_id, available


async def test_core_nord_pools_prices_from_its_action(hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(at(2026, 12, 2, 23, 50))
    asked: list[dict[str, Any]] = []

    async def answer(call: ServiceCall) -> dict[str, Any]:
        asked.append(dict(call.data))
        return {"FI": nord_pool_day(call.data["date"])}

    entry_id, _ = await nord_pool(hass, True, answer)
    await setup(hass, entry)

    # 23:50 in Helsinki is 22:50 in Oslo, so Nord Pool's today is the 2nd. The hour after Helsinki's
    # midnight is in its 1st, and tomorrow is asked as it is out.
    assert [(call["date"], call["areas"], call["config_entry"]) for call in asked] == [
        ("2026-12-01", ["FI"], entry_id),
        ("2026-12-02", ["FI"], entry_id),
        ("2026-12-03", ["FI"], entry_id),
    ]
    attributes = site_price(hass, entry)
    assert [slot["time"] for slot in attributes[TODAY]] == [at(2026, 12, 2, h).isoformat() for h in range(24)]
    assert attributes[TODAY][0]["price"] == pytest.approx(energy(0.1) + 2.0 * 1.255)
    # Nord Pool's 2nd ends at 01 in Helsinki, and its 3rd runs on to 01 on the 4th, past tomorrow, which is cut.
    assert attributes[TOMORROW][-1]["time"] == at(2026, 12, 3, 23).isoformat()


async def test_after_midnight_nord_pools_day_is_still_the_one_before(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    # 00:30 on the 3rd in Helsinki is 23:30 on the 2nd in Oslo.
    freezer.move_to(at(2026, 12, 3, 0, 30))
    asked: list[str] = []

    async def answer(call: ServiceCall) -> dict[str, Any]:
        asked.append(call.data["date"])
        return {"FI": nord_pool_day(call.data["date"])}

    await nord_pool(hass, True, answer)
    await setup(hass, entry)
    assert asked == ["2026-12-02", "2026-12-03"]
    attributes = site_price(hass, entry)
    assert [slot["time"] for slot in attributes[TODAY]] == [at(2026, 12, 3, h).isoformat() for h in range(24)]
    assert len(attributes[TOMORROW]) == 1


async def test_tomorrow_is_asked_from_nord_pool_once_it_is_out(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(at(2026, 12, 2, 12))
    asked: list[str] = []

    async def answer(call: ServiceCall) -> dict[str, Any]:
        asked.append(call.data["date"])
        return {"FI": nord_pool_day(call.data["date"])}

    _, available = await nord_pool(hass, False, answer)
    await setup(hass, entry)
    assert asked == ["2026-12-01", "2026-12-02"]
    # Nord Pool's day ends at 01 in Helsinki, so its today gives tomorrow's first hour.
    assert len(site_price(hass, entry)[TOMORROW]) == 1

    # Tomorrow's prices come out between two of the spot price's changes.
    hass.states.async_set(available, "on")
    await hass.async_block_till_done()
    assert asked == ["2026-12-01", "2026-12-02", "2026-12-01", "2026-12-02", "2026-12-03"]
    assert len(site_price(hass, entry)[TOMORROW]) == 24


async def test_tomorrow_is_looked_for_from_the_publishing_hour_until_it_comes(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    # 13:40 in Helsinki is 12:40 in Oslo.
    freezer.move_to(at(2026, 12, 2, 13, 40))
    asked: list[str] = []
    out = False

    async def answer(call: ServiceCall) -> dict[str, Any]:
        asked.append(call.data["date"])
        return {"FI": nord_pool_day(call.data["date"]) if out or call.data["date"] < "2026-12-03" else []}

    async def tick(hour: int, minute: int) -> None:
        freezer.move_to(at(2026, 12, 2, hour, minute))
        async_fire_time_changed(hass, at(2026, 12, 2, hour, minute))
        await hass.async_block_till_done(wait_background_tasks=True)

    await nord_pool(hass, False, answer)
    await setup(hass, entry)
    await tick(13, 45)
    assert "2026-12-03" not in asked
    await tick(14, 0)
    assert asked.count("2026-12-03") == 1
    await tick(14, 1)
    assert asked.count("2026-12-03") == 1
    out = True
    # The sensor is off all along.
    await tick(14, 15)
    assert asked.count("2026-12-03") == 2
    assert len(site_price(hass, entry)[TOMORROW]) == 24
    await tick(14, 30)
    assert asked.count("2026-12-03") == 2


async def test_tomorrow_failing_before_it_is_known_to_be_out_leaves_today(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(at(2026, 12, 2, 14, 2))

    async def answer(call: ServiceCall) -> dict[str, Any]:
        if call.data["date"] == "2026-12-03":
            raise HomeAssistantError("Nord Pool is down")
        return {"FI": nord_pool_day(call.data["date"])}

    await nord_pool(hass, False, answer)
    await setup(hass, entry)
    assert len(site_price(hass, entry)[TODAY]) == 24


async def test_a_change_during_a_read_is_read_after_it(hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(at(2026, 12, 2, 12))
    release = asyncio.Event()
    asked: list[str] = []

    async def answer(call: ServiceCall) -> dict[str, Any]:
        asked.append(call.data["date"])
        await release.wait()
        return {"FI": nord_pool_day(call.data["date"])}

    _, available = await nord_pool(hass, False, answer)
    entry.add_to_hass(hass)
    hass.states.async_set(METER, "1000", {"unit_of_measurement": "kWh"})
    assert await hass.config_entries.async_setup(entry.entry_id)
    # The first read waits for Nord Pool while tomorrow comes out.
    hass.states.async_set(available, "on")
    release.set()
    await hass.async_block_till_done()
    assert asked == ["2026-12-01", "2026-12-02", "2026-12-01", "2026-12-02", "2026-12-03"]
    assert len(site_price(hass, entry)[TOMORROW]) == 24


async def test_a_failed_read_keeps_the_last_forecast(hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(at(2026, 12, 2, 12))
    failing = False

    async def answer(call: ServiceCall) -> dict[str, Any]:
        if failing:
            raise HomeAssistantError("Nord Pool is down")
        return {"FI": nord_pool_day(call.data["date"])}

    await nord_pool(hass, False, answer)
    await setup(hass, entry)
    before = site_price(hass, entry)[TODAY]
    failing = True
    hass.states.async_set(SPOT, "0.2")
    await hass.async_block_till_done()
    assert site_price(hass, entry)[TODAY] == before


async def test_nothing_is_asked_before_home_assistant_has_started(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(at(2026, 12, 2, 12))
    hass.set_state(CoreState.starting)
    asked: list[str] = []

    async def answer(call: ServiceCall) -> dict[str, Any]:
        asked.append(call.data["date"])
        return {"FI": []}

    await nord_pool(hass, False, answer)
    await setup(hass, entry)
    # The price integration sets its sensors up while Home Assistant starts.
    hass.states.async_set(SPOT, "0.2")
    await hass.async_block_till_done()
    assert asked == []

    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()
    assert asked == ["2026-12-01", "2026-12-02"]
