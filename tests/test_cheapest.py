"""The cheapest hours: which are chosen, when, and what their entities show."""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.config_entries import SOURCE_USER, ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.utility_cost_tracker.cheapest import Cheapest, Search, cheapest, total_slots
from custom_components.utility_cost_tracker.const import DOMAIN, SUBENTRY_CHEAPEST
from custom_components.utility_cost_tracker.forecast import PricedSlot, Slot

from .conftest import METER, SPOT

TZ = ZoneInfo("Europe/Helsinki")
HOUR = timedelta(hours=1)
DAY = (time(0), time(0))
NIGHT = (time(22), time(7))


def at(*args: int) -> datetime:
    return datetime(*args, tzinfo=TZ)


def hourly(start: datetime, prices: list[float], length: timedelta = HOUR) -> list[Slot]:
    first = start.astimezone(UTC)
    return [Slot(first + length * index, first + length * (index + 1), price) for index, price in enumerate(prices)]


def search(hours: float, window: tuple[time, time], in_a_row: bool) -> Search:
    return Search(timedelta(hours=hours), *window, in_a_row)


def hours_on(wanted: Search, slots: list[Slot], start: datetime, count: int) -> list[int]:
    """The hours, counted from the start, that are among the cheapest."""
    first = start.astimezone(UTC)
    return [index for index in range(count) if cheapest(wanted, slots, (first + HOUR * index).astimezone(TZ)).now]


# A day whose three cheapest hours are apart, while the cheapest two in a row are elsewhere.
PRICES = [9.0] * 24
PRICES[3], PRICES[12], PRICES[20] = 1.0, 2.0, 3.0
PRICES[15] = PRICES[16] = 4.0


def test_the_cheapest_hours_in_a_row_and_one_by_one() -> None:
    midnight = at(2026, 12, 2)
    slots = hourly(midnight, PRICES)
    assert hours_on(search(2, DAY, True), slots, midnight, 24) == [15, 16]
    assert hours_on(search(3, DAY, False), slots, midnight, 24) == [3, 12, 20]


def test_the_choice_stays_once_the_hours_have_passed() -> None:
    midnight = at(2026, 12, 2)
    slots = hourly(midnight, PRICES)
    wanted = search(1, DAY, True)
    assert cheapest(wanted, slots, at(2026, 12, 2, 1)) == Cheapest(False, at(2026, 12, 2, 3))
    assert cheapest(wanted, slots, at(2026, 12, 2, 3, 30)) == Cheapest(True, at(2026, 12, 2, 3))
    # Nothing is known of the next day yet.
    assert cheapest(wanted, slots, at(2026, 12, 2, 4)) == Cheapest(False, None)
    both = hourly(midnight, PRICES + PRICES)
    assert cheapest(wanted, both, at(2026, 12, 2, 4)) == Cheapest(False, at(2026, 12, 3, 3))


def test_a_window_over_midnight_waits_for_all_of_its_prices() -> None:
    midnight = at(2026, 12, 2)
    wanted = search(1, NIGHT, True)
    today = hourly(midnight, [5.0] * 24)
    assert cheapest(wanted, today, at(2026, 12, 2, 12)) == Cheapest()
    slots = hourly(midnight, [5.0] * 24 + PRICES)
    assert cheapest(wanted, slots, at(2026, 12, 2, 12)) == Cheapest(False, at(2026, 12, 3, 3))
    assert cheapest(wanted, slots, at(2026, 12, 3, 3)) == Cheapest(True, at(2026, 12, 3, 3))
    assert cheapest(wanted, slots[:26] + slots[27:], at(2026, 12, 2, 12)) == Cheapest()


def test_the_sources_own_slots_are_used_and_a_length_between_two_takes_the_longer() -> None:
    quarters = hourly(at(2026, 12, 2), [8.0, 1.0, 8.0, 2.0] + [8.0] * 92, timedelta(minutes=15))
    wanted = search(0.5, DAY, False)
    on = [minute for minute in range(0, 60, 15) if cheapest(wanted, quarters, at(2026, 12, 2, 0, minute)).now]
    assert on == [15, 45]
    assert hours_on(search(1.25, DAY, True), hourly(at(2026, 12, 2), PRICES), at(2026, 12, 2), 24) == [15, 16]


def test_a_slot_partly_outside_the_window_is_not_chosen() -> None:
    prices = [1.0] + [5.0] * 23
    wanted = Search(HOUR, time(0, 30), time(3), True)
    assert cheapest(wanted, hourly(at(2026, 12, 2), prices), at(2026, 12, 2, 0, 45)) == Cheapest(False, at(2026, 12, 2, 1))


@pytest.mark.parametrize("in_a_row", [True, False])
def test_the_earliest_of_alike_prices_is_chosen(in_a_row: bool) -> None:
    midnight = at(2026, 12, 2)
    prices = [9.0] * 5 + [2.0] * 2 + [9.0] * 5 + [2.0] * 2 + [9.0] * 10
    assert hours_on(search(2, DAY, in_a_row), hourly(midnight, prices), midnight, 24) == [5, 6]


@pytest.mark.parametrize("in_a_row", [True, False])
def test_as_many_hours_as_fit_are_chosen_when_the_window_is_short_of_them(in_a_row: bool) -> None:
    # The window's ends cut the hourly slots, so only one is wholly inside it.
    cut = Search(2 * HOUR, time(22, 30), time(0, 30), in_a_row)
    assert hours_on(cut, hourly(at(2026, 12, 2), [5.0] * 48), at(2026, 12, 2), 24) == [23]
    # The clocks go forward from 03 to 04 on 29 March 2026, so the night from 22 to 07 has eight hours.
    evening = at(2026, 3, 28, 22)
    assert hours_on(search(9, NIGHT, in_a_row), hourly(evening, [5.0] * 20), evening, 12) == list(range(8))


def test_a_night_over_the_springs_change() -> None:
    evening = at(2026, 3, 28, 22)
    prices = [9.0] * 20
    # The sixth hour from 22 starts at 04, as 03 is skipped.
    prices[5] = 1.0
    assert cheapest(search(1, NIGHT, True), hourly(evening, prices), evening) == Cheapest(False, at(2026, 3, 29, 4))


def test_the_hour_that_comes_twice_in_the_autumn() -> None:
    # The clocks go back from 04 to 03 on 25 October 2026, so the day has 25 hours, and its fifth is the second 03.
    midnight = at(2026, 10, 25)
    prices = [9.0] * 25
    prices[4] = 1.0
    priced = [PricedSlot(slot.start.astimezone(TZ), slot.end.astimezone(TZ), {"total": slot.price}) for slot in hourly(midnight, prices)]
    slots = total_slots(priced)
    assert len(slots) == 25
    assert hours_on(search(1, DAY, True), slots, midnight, 25) == [4]


def searching(subentry_id: str, title: str, hours: float = 1) -> ConfigSubentryData:
    data = {"hours": hours, "in_a_row": True, "start": "22:00:00", "end": "07:00:00"}
    return ConfigSubentryData(subentry_id=subentry_id, subentry_type=SUBENTRY_CHEAPEST, title=title, data=data, unique_id=None)


def with_searches(entry: MockConfigEntry, *searches: ConfigSubentryData) -> MockConfigEntry:
    kept = [
        ConfigSubentryData(
            subentry_id=sub.subentry_id, subentry_type=sub.subentry_type, title=sub.title, data=dict(sub.data), unique_id=None
        )
        for sub in entry.subentries.values()
    ]
    return MockConfigEntry(domain=DOMAIN, title=entry.title, data=dict(entry.data), subentries_data=[*kept, *searches])


def spot_day(day: datetime, cheap: int | None = None) -> list[dict[str, Any]]:
    first = day.astimezone(UTC)
    return [{"time": (first + HOUR * hour).isoformat(), "price": 0.01 if hour == cheap else 0.1} for hour in range(24)]


def shown(hass: HomeAssistant, entry: MockConfigEntry, subentry_id: str) -> tuple[str, str]:
    registry = er.async_get(hass)
    states = []
    for platform, key in (("binary_sensor", "now"), ("sensor", "start")):
        entity_id = registry.async_get_entity_id(platform, DOMAIN, f"{entry.entry_id}_{subentry_id}_{key}")
        assert entity_id
        states.append(hass.states.get(entity_id).state)
    return states[0], states[1]


async def setup(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    hass.states.async_set(METER, "1000", {"unit_of_measurement": "kWh"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)


@pytest.mark.usefixtures("helsinki")
async def test_the_entities_over_a_night_whose_first_hours_the_source_no_longer_lists(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    entry = with_searches(entry, searching("dishwasher", "Dishwasher"))
    today, tomorrow = at(2026, 12, 2), at(2026, 12, 3)
    freezer.move_to(at(2026, 12, 2, 12))
    hass.states.async_set(SPOT, "0.1", {"prices_today": spot_day(today), "prices_tomorrow": []})
    await setup(hass, entry)
    assert shown(hass, entry, "dishwasher") == ("unknown", "unknown")

    hass.states.async_set(SPOT, "0.1", {"prices_today": spot_day(today), "prices_tomorrow": spot_day(tomorrow, 3)})
    await hass.async_block_till_done(wait_background_tasks=True)
    start = at(2026, 12, 3, 3).astimezone(UTC).isoformat()
    assert shown(hass, entry, "dishwasher") == ("off", start)

    # After midnight the source's today is the new day, so the night's first two hours are only in the kept prices.
    freezer.move_to(at(2026, 12, 3, 0, 1))
    hass.states.async_set(SPOT, "0.1", {"prices_today": spot_day(tomorrow, 3), "prices_tomorrow": []})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert shown(hass, entry, "dishwasher") == ("off", start)
    freezer.move_to(at(2026, 12, 3, 3))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert shown(hass, entry, "dishwasher") == ("on", start)


@pytest.mark.usefixtures("helsinki", "entity_registry_enabled_by_default")
async def test_a_new_price_writes_the_prices_and_the_cheapest_hours_and_not_the_costs(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    entry = with_searches(entry, searching("dishwasher", "Dishwasher"))
    # Off the minute, so the clock's tick writes nothing in between.
    freezer.move_to(at(2026, 12, 2, 12, 0, 20))
    forecast = {"prices_today": spot_day(at(2026, 12, 2)), "prices_tomorrow": spot_day(at(2026, 12, 3), 3)}
    hass.states.async_set(SPOT, "0.1", forecast)
    await setup(hass, entry)
    registry = er.async_get(hass)
    written = {
        key: registry.async_get_entity_id(platform, DOMAIN, f"{entry.entry_id}_{key}")
        for platform, key in (
            ("sensor", "price"),
            ("sensor", "total_month"),
            ("binary_sensor", "dishwasher_now"),
            ("sensor", "dishwasher_start"),
        )
    }
    before = {key: hass.states.get(entity_id).last_reported for key, entity_id in written.items()}

    freezer.tick(1)
    hass.states.async_set(SPOT, "0.2", forecast)
    await hass.async_block_till_done(wait_background_tasks=True)
    after = {key: hass.states.get(entity_id).last_reported for key, entity_id in written.items()}
    assert {key for key in written if after[key] != before[key]} == {"price", "dishwasher_now", "dishwasher_start"}


@pytest.mark.usefixtures("helsinki")
async def test_a_reload_keeps_the_entities_and_a_removed_search_takes_its_own(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry = with_searches(entry, searching("dishwasher", "Dishwasher"), searching("dryer", "Dryer"))
    hass.states.async_set(SPOT, "0.1")
    await setup(hass, entry)
    registry = er.async_get(hass)
    before = {entity.entity_id for entity in er.async_entries_for_config_entry(registry, entry.entry_id)}
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert {entity.entity_id for entity in er.async_entries_for_config_entry(registry, entry.entry_id)} == before
    hass.config_entries.async_remove_subentry(entry, "dryer")
    await hass.async_block_till_done(wait_background_tasks=True)
    after = {entity.entity_id for entity in er.async_entries_for_config_entry(registry, entry.entry_id)}
    assert {entity_id.split(".")[0] for entity_id in before - after} == {"binary_sensor", "sensor"}
    assert len(before - after) == 2


FORM = {"name": "Dishwasher", "hours": 2, "in_a_row": True, "start": "22:00:00", "end": "07:00:00"}


async def test_the_form_refuses_more_hours_than_the_part_of_the_day_has(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, SUBENTRY_CHEAPEST), context={"source": SOURCE_USER})
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**FORM, "hours": 9.25})
    assert result["errors"] == {"hours": "too_long"}
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**FORM, "hours": 24, "start": "07:00:00"})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    subentry = next(sub for sub in entry.subentries.values() if sub.subentry_type == SUBENTRY_CHEAPEST)
    result = await entry.start_subentry_reconfigure_flow(hass, subentry.subentry_id)
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], FORM)
    assert result["reason"] == "reconfigure_successful"
    subentry = entry.subentries[subentry.subentry_id]
    assert (subentry.title, dict(subentry.data)) == ("Dishwasher", {key: value for key, value in FORM.items() if key != "name"})
    await hass.async_block_till_done()


async def test_a_site_without_a_changing_price_has_no_cheapest_hours(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    hass.config_entries.async_remove_subentry(entry, "spot")
    result = await hass.config_entries.subentries.async_init((entry.entry_id, SUBENTRY_CHEAPEST), context={"source": SOURCE_USER})
    assert (result["type"], result["reason"]) == (FlowResultType.ABORT, "no_changing_price")
