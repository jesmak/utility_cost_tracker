"""Counting in Home Assistant: from the meter's state changes to the sensors, across reloads and restarts."""

from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.utility_cost_tracker.const import DOMAIN

from .conftest import METER, SPOT

TZ = ZoneInfo("Europe/Helsinki")

pytestmark = pytest.mark.usefixtures("helsinki", "entity_registry_enabled_by_default")


def sensor(hass: HomeAssistant, unique_id: str) -> float | None:
    entity_id = er.async_get(hass).async_get_entity_id("sensor", DOMAIN, unique_id)
    assert entity_id, unique_id
    state = hass.states.get(entity_id)
    assert state
    return None if state.state in ("unknown", STATE_UNAVAILABLE) else float(state.state)


async def setup(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


async def meter(hass: HomeAssistant, value: float | str) -> None:
    hass.states.async_set(METER, str(value), {"unit_of_measurement": "kWh"})
    await hass.async_block_till_done()


async def test_counts_each_part_and_the_totals(hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(datetime(2026, 11, 25, 12, 0, tzinfo=TZ))
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    await meter(hass, 1002)

    id_ = entry.entry_id
    assert sensor(hass, f"{id_}_spot_day") == pytest.approx(2 * 20 * 0.01)
    assert sensor(hass, f"{id_}_margin_day") == pytest.approx(2 * 0.5 * 0.01)
    assert sensor(hass, f"{id_}_day_day") == pytest.approx(2 * 4.0 * 0.01)
    assert sensor(hass, f"{id_}_night_day") == 0
    assert sensor(hass, f"{id_}_transfer_usage_day") == pytest.approx(0.08)
    # The monthly fee shows in the month, never in the day or hour.
    assert sensor(hass, f"{id_}_basic_month") == pytest.approx(10.0)
    registry = er.async_get(hass)
    assert registry.async_get_entity_id("sensor", DOMAIN, f"{id_}_basic_day") is None
    assert registry.async_get_entity_id("sensor", DOMAIN, f"{id_}_basic_hour") is None
    assert sensor(hass, f"{id_}_energy_usage_with_tax_day") == pytest.approx(0.41 * 1.255, abs=1e-4)
    assert sensor(hass, f"{id_}_transfer_total_month") == pytest.approx((0.08 + 10.0) * 1.255, abs=1e-4)
    assert sensor(hass, f"{id_}_total_month") == pytest.approx((0.41 + 0.08 + 10.0) * 1.255, abs=1e-4)
    assert sensor(hass, f"{id_}_tax_day") == pytest.approx((0.41 + 0.08) * 0.255, abs=1e-4)
    # The site types its prices in hundredths, so its price sensors show them in hundredths too.
    assert sensor(hass, f"{id_}_price") == pytest.approx((20.5 + 4.0) * 1.255)
    price = hass.states.get(er.async_get(hass).async_get_entity_id("sensor", DOMAIN, f"{id_}_price"))
    assert price.attributes["unit_of_measurement"] == "c/kWh"

    state = hass.states.get(er.async_get(hass).async_get_entity_id("sensor", DOMAIN, f"{id_}_total_month"))
    assert state.attributes["unit_of_measurement"] == "EUR"
    assert state.attributes["state_class"] == "total"
    assert state.attributes["last_reset"] == datetime(2026, 11, 1, tzinfo=TZ).isoformat()


async def test_an_unavailable_meter_and_a_reload_count_nothing_twice(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(datetime(2026, 11, 25, 12, 0, tzinfo=TZ))
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    await meter(hass, 1001)
    await meter(hass, STATE_UNAVAILABLE)
    await meter(hass, 1001)
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    await meter(hass, 1001)

    assert sensor(hass, f"{entry.entry_id}_margin_month") == pytest.approx(0.005)
    assert sensor(hass, f"{entry.entry_id}_basic_month") == pytest.approx(10.0)


async def test_a_meter_writes_only_the_costs_and_only_when_its_reading_changes(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    # Off the minute, so the clock's tick writes nothing in between.
    freezer.move_to(datetime(2026, 11, 25, 12, 0, 20, tzinfo=TZ))
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    await meter(hass, 1001)
    registry = er.async_get(hass)
    cost = registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_total_month")
    price = registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_price")
    written = {entity_id: hass.states.get(entity_id).last_reported for entity_id in (cost, price)}

    freezer.tick(1)
    hass.states.async_set(METER, "1001", {"unit_of_measurement": "kWh", "friendly_name": "Meter"})
    await hass.async_block_till_done()
    assert hass.states.get(cost).last_reported == written[cost]

    await meter(hass, 1002)
    assert hass.states.get(cost).last_reported != written[cost]
    assert hass.states.get(price).last_reported == written[price]


async def test_a_cost_that_changes_past_the_fourth_decimal_writes_no_new_state(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(datetime(2026, 11, 25, 12, 0, 20, tzinfo=TZ))
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    await meter(hass, 1001)
    registry = er.async_get(hass)
    costs = [
        registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_{key}")
        for key in ("total_month", "energy_total_month", "spot_month")
    ]
    written = {entity_id: hass.states.get(entity_id).last_updated for entity_id in costs}

    freezer.tick(1)
    # A hundred-thousandth of a kWh, a few millionths of a euro.
    await meter(hass, 1001.00001)
    assert {entity_id: hass.states.get(entity_id).last_updated for entity_id in costs} == written

    await meter(hass, 1001.001)
    assert all(hass.states.get(entity_id).last_updated != written[entity_id] for entity_id in costs)


async def test_continues_from_storage_and_counts_what_came_while_it_was_away(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(datetime(2026, 11, 25, 12, 0, tzinfo=TZ))
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    await meter(hass, 1001)
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.NOT_LOADED

    await meter(hass, 1003)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert sensor(hass, f"{entry.entry_id}_margin_month") == pytest.approx(3 * 0.005)


async def test_a_meter_that_reports_all_the_time_is_still_saved(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory, hass_storage: dict
) -> None:
    freezer.move_to(datetime(2026, 11, 25, 12, 0, 20, tzinfo=TZ))
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    for tenth in range(1, 10):
        freezer.tick(10)
        async_fire_time_changed(hass)
        await meter(hass, 1000 + tenth / 10)
    assert hass_storage[f"{DOMAIN}.{entry.entry_id}"]["data"]["readings"][METER] > 1000


async def test_a_new_day_and_month_start_at_midnight_and_the_monthly_fee_comes_with_the_month(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(datetime(2026, 11, 30, 23, 50, tzinfo=TZ))
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    await meter(hass, 1001)
    assert sensor(hass, f"{entry.entry_id}_margin_day") == pytest.approx(0.005)

    freezer.move_to(datetime(2026, 12, 1, 0, 0, 0, tzinfo=TZ))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert sensor(hass, f"{entry.entry_id}_margin_day") == 0
    assert sensor(hass, f"{entry.entry_id}_margin_month") == 0
    assert sensor(hass, f"{entry.entry_id}_basic_month") == pytest.approx(10.0)


async def test_the_night_price_applies_at_night(hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(datetime(2026, 11, 25, 23, 0, tzinfo=TZ))
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    await meter(hass, 1001)
    assert sensor(hass, f"{entry.entry_id}_night_day") == pytest.approx(0.02)
    assert sensor(hass, f"{entry.entry_id}_day_day") == 0


async def test_removing_the_entry_removes_its_storage(hass: HomeAssistant, entry: MockConfigEntry, hass_storage: dict) -> None:
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    assert await hass.config_entries.async_unload(entry.entry_id)
    key = f"{DOMAIN}.{entry.entry_id}"
    assert key in hass_storage
    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert key not in hass_storage


async def test_removing_an_item_removes_its_sensors(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    registry = er.async_get(hass)
    assert registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_margin_day")
    assert hass.config_entries.async_remove_subentry(entry, "margin")
    await hass.async_block_till_done()
    assert registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_margin_day") is None
    assert registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_spot_day")


async def test_the_price_unit_comes_from_the_meter_when_the_site_was_saved_without_one(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry = MockConfigEntry(
        domain=DOMAIN, title=entry.title, data={**entry.data, "unit": None, "price_unit": "currency"}, subentries_data=[]
    )
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    entity_id = er.async_get(hass).async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_price")
    assert hass.states.get(entity_id).attributes["unit_of_measurement"] == "EUR/kWh"


async def test_an_income_element_s_sensors_show_it_positive_and_every_part_s_negative_value_too(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(datetime(2026, 11, 25, 12, 0, tzinfo=TZ))
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    entry.add_to_hass(hass)
    hass.config_entries.async_update_subentry(entry, entry.subentries["energy"], data={"tax": 25.5, "income": True})
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await meter(hass, 1002)

    id_ = entry.entry_id
    income = (2 * 20 + 2 * 0.5) * 0.01
    assert sensor(hass, f"{id_}_energy_usage_day") == pytest.approx(income)
    registry = er.async_get(hass)
    state = hass.states.get(registry.async_get_entity_id("sensor", DOMAIN, f"{id_}_energy_total_day"))
    assert state.attributes["negative_value"] == pytest.approx(-income * 1.255, abs=1e-4)
    spot = hass.states.get(registry.async_get_entity_id("sensor", DOMAIN, f"{id_}_spot_day"))
    assert spot.attributes["negative_value"] == pytest.approx(-2 * 20 * 0.01)
    # A cost element's sensors have it too, and the site's total, which is the sum of both sides, doesn't.
    transfer = hass.states.get(registry.async_get_entity_id("sensor", DOMAIN, f"{id_}_transfer_total_day"))
    assert transfer.attributes["negative_value"] == pytest.approx(-0.08 * 1.255, abs=1e-4)
    total = hass.states.get(registry.async_get_entity_id("sensor", DOMAIN, f"{id_}_total_day"))
    assert "negative_value" not in total.attributes
    assert sensor(hass, f"{id_}_total_day") == pytest.approx((0.08 - income) * 1.255, abs=1e-4)


async def test_renamed_entities_are_followed_and_nothing_used_is_missed(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(datetime(2026, 11, 25, 12, 0, tzinfo=TZ))
    registry = er.async_get(hass)
    for entity_id in (METER, SPOT):
        object_id = entity_id.split(".")[1]
        registry.async_get_or_create("sensor", "test", object_id, suggested_object_id=object_id)
    hass.states.async_set(SPOT, "0.2")
    await meter(hass, 1000)
    await setup(hass, entry)
    await meter(hass, 1001)

    registry.async_update_entity(METER, new_entity_id="sensor.renamed_meter")
    hass.states.async_remove(METER)
    registry.async_update_entity(SPOT, new_entity_id="sensor.renamed_price")
    hass.states.async_remove(SPOT)
    hass.states.async_set("sensor.renamed_price", "0.3")
    await hass.async_block_till_done()
    assert entry.data["consumption_entity"] == "sensor.renamed_meter"
    assert entry.subentries["spot"].data["price_entity"] == "sensor.renamed_price"

    # The first reading under the new ID is counted from the last one under the old.
    hass.states.async_set("sensor.renamed_meter", "1003", {"unit_of_measurement": "kWh"})
    await hass.async_block_till_done()
    assert sensor(hass, f"{entry.entry_id}_spot_day") == pytest.approx(1 * 0.2 + 2 * 0.3)
