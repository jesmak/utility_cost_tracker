"""Past prices and predictions: pricing a prediction, freezing it once the price is out, and the websocket command."""

from __future__ import annotations

from dataclasses import replace
from datetime import UTC, datetime, time, timedelta
from typing import Any
from unittest.mock import MagicMock

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import MockConfigEntry

from custom_components.utility_cost_tracker.const import DOMAIN
from custom_components.utility_cost_tracker.forecast import PricedSlot, Slot, item_prices, predicted_prices
from custom_components.utility_cost_tracker.prices import PriceHistory
from custom_components.utility_cost_tracker.tariff import TIME_WINDOW, Ledger, Window

from .conftest import SPOT, item
from .test_forecast import SITE, TZ, at, energy, quarters, setup

PREDICTION = "sensor.spot_prediction"

pytestmark = pytest.mark.usefixtures("helsinki", "entity_registry_enabled_by_default")


def hours(start: datetime, prices: list[float]) -> list[Slot]:
    return [Slot(start + timedelta(hours=i), start + timedelta(hours=i + 1), price) for i, price in enumerate(prices)]


def predicted(prediction_taxed: bool, item_taxed: bool, addend: float = 0.0) -> float:
    spot = replace(
        SITE.items[0],
        prediction_entity=PREDICTION,
        prediction_includes_tax=prediction_taxed,
        includes_tax=item_taxed,
        addend=addend,
    )
    ledger = Ledger(replace(SITE, items=(spot,), elements=SITE.elements[:1]))
    start = at(2026, 12, 3, 12)
    return predicted_prices(ledger, {PREDICTION: hours(start, [10.0])}, start, start, 100, TZ)[0].prices["total"]


def test_a_prediction_with_tax_is_taxed_once_whatever_the_items_own_price_includes() -> None:
    assert predicted(prediction_taxed=False, item_taxed=False) == pytest.approx(12.55)
    assert predicted(prediction_taxed=True, item_taxed=False) == pytest.approx(10.0)
    assert predicted(prediction_taxed=True, item_taxed=True) == pytest.approx(10.0)
    assert predicted(prediction_taxed=False, item_taxed=True) == pytest.approx(12.55)


def test_the_addition_is_taxed_as_the_item_is_not_as_the_prediction_is() -> None:
    assert predicted(prediction_taxed=True, item_taxed=False, addend=1.0) == pytest.approx(10.0 + 1.255)
    assert predicted(prediction_taxed=False, item_taxed=True, addend=1.0) == pytest.approx(12.55 + 1.0)


def priced(start: datetime, total: float, length: int = 60) -> PricedSlot:
    return PricedSlot(start, start + timedelta(minutes=length), {"total": total})


def test_a_prediction_stays_as_it_was_before_the_price_came_out() -> None:
    history = PriceHistory()
    now = at(2026, 12, 3, 10)
    slot = at(2026, 12, 4, 10)
    history.add_known([priced(at(2026, 12, 3, 10), 5.0)], now)
    history.add_predicted([priced(slot, 7.0)], now)
    history.add_predicted([priced(slot, 8.0)], now)
    history.add_known([priced(slot, 9.0)], now)
    history.add_predicted([priced(slot, 9.0)], now)
    assert [row[2] for row in history.predictions()] == [8.0]


def test_a_slot_that_has_ended_keeps_its_price() -> None:
    history = PriceHistory()
    past, ahead = at(2026, 12, 3, 8), at(2026, 12, 3, 12)
    history.add_known([priced(past, 5.0), priced(ahead, 6.0)], at(2026, 12, 3, 8))
    history.add_known([priced(past, 50.0), priced(ahead, 60.0)], at(2026, 12, 3, 10))
    assert [slot.prices["total"] for slot in history.slots()] == [5.0, 60.0]


def test_a_week_is_kept_and_stored() -> None:
    history = PriceHistory()
    now = at(2026, 12, 10, 12)
    history.add_known([priced(at(2026, 12, 3, 10), 1.0), priced(at(2026, 12, 3, 12), 2.0)], now)
    history.prune(now)
    assert [slot.prices["total"] for slot in history.slots()] == [2.0]
    loaded = PriceHistory()
    loaded.load(history.dump())
    assert loaded.known == history.known
    assert loaded.predicted == history.predicted


def test_the_hour_that_comes_twice_in_the_autumn_is_kept_twice() -> None:
    # The clocks go back from 04 to 03 on 25 October 2026.
    first = at(2026, 10, 25, 2).astimezone(UTC)
    slots = [
        PricedSlot((first + timedelta(hours=n)).astimezone(TZ), (first + timedelta(hours=n + 1)).astimezone(TZ), {"total": float(n)})
        for n in range(4)
    ]
    history = PriceHistory()
    history.add_known(slots[:2], first)
    history.add_predicted(slots, first)
    assert [row[2] for row in history.predictions()] == [2.0, 3.0]
    history.add_known(slots, first)
    assert [slot.prices["total"] for slot in history.slots()] == [0.0, 1.0, 2.0, 3.0]


@pytest.fixture
def predicted_entry(entry: MockConfigEntry) -> MockConfigEntry:
    spot: dict[str, Any] = {"element": "energy", "kind": "sensor", "price_entity": SPOT, "multiplier": 100, "addend": 0}
    spot |= {"prediction_entity": PREDICTION, "prediction_multiplier": 1, "prediction_includes_tax": True}
    subentries = [dict(sub.as_dict()) for sub in entry.subentries.values() if sub.subentry_id != "spot"]
    return MockConfigEntry(domain=DOMAIN, title=entry.title, data=entry.data, subentries_data=[*subentries, item("spot", "Spot", spot)])


def listed(slots: list[Slot]) -> list[dict[str, Any]]:
    return [{"time": slot.start.isoformat(), "price": slot.price} for slot in slots]


def test_the_sensor_items_prices_are_before_tax_per_unit_of_the_sites_meter() -> None:
    spot = replace(SITE.items[0], includes_tax=True, addend=0.5, factor=0.5)
    ledger = Ledger(replace(SITE, items=(spot, *SITE.items[1:])))
    slots = quarters(at(2026, 12, 3, 12), [0.1, -0.05])
    prices = item_prices(ledger, {SPOT: slots}, at(2026, 12, 3, 12, 15), TZ)
    # The slot that has ended is left out, and so are the items without a sensor.
    assert list(prices) == ["spot"]
    [(slot, tax)] = prices["spot"]
    before = (-0.05 * 100 + 0.5) / 1.255 * SITE.scale * 0.5
    assert slot.start == at(2026, 12, 3, 12, 15)
    assert slot.price == pytest.approx(before)
    assert tax == pytest.approx(before * 0.255)


def test_an_item_costs_nothing_outside_its_window_and_the_sites_factor_is_in_its_price() -> None:
    spot = replace(SITE.items[0], timing=TIME_WINDOW, window=Window(time(7), time(22)))
    ledger = Ledger(replace(SITE, items=(spot,), factor=2.0))
    prices = item_prices(ledger, {SPOT: hours(at(2026, 12, 3, 21), [0.1, 0.1])}, at(2026, 12, 3, 21), TZ)
    amounts = [slot.price for slot, _ in prices["spot"]]
    assert amounts == pytest.approx([0.1 * 100 * SITE.scale * 2, 0])


def test_an_item_with_a_meter_of_its_own_has_no_prices_to_estimate_by() -> None:
    metered = replace(SITE.items[0], consumption_entity="sensor.charger")
    ledger = Ledger(replace(SITE, items=(metered,)))
    assert item_prices(ledger, {SPOT: quarters(at(2026, 12, 3, 12), [0.1])}, at(2026, 12, 3, 12), TZ) == {}


def ask(hass: HomeAssistant, entry: MockConfigEntry) -> dict[str, Any]:
    """The command's answer, asked past the login, whose token a frozen clock makes invalid."""
    handler, _ = hass.data["websocket_api"][f"{DOMAIN}/prices"]
    connection = MagicMock()
    handler(hass, connection, {"id": 1, "entry_id": entry.entry_id})
    return connection.send_result.call_args.args[1]


async def test_the_command_gives_known_prices_and_what_is_ahead_of_them(
    hass: HomeAssistant, predicted_entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    now = at(2026, 12, 2, 12, 5)
    freezer.move_to(now)
    known = quarters(at(2026, 12, 2, 12), [0.1] * 4)
    # The source lists the hour that is out too, as it rewrites its past.
    ahead = hours(at(2026, 12, 2, 12), [11.0, 12.0, 13.0])
    hass.states.async_set(SPOT, "0.1", {"prices_today": listed(known)})
    hass.states.async_set(PREDICTION, "12", {"forecast": listed(ahead)})
    await setup(hass, predicted_entry)

    result = ask(hass, predicted_entry)
    assert len(result["known"]) == 4
    handler, _ = hass.data["websocket_api"][f"{DOMAIN}/item_prices"]
    connection = MagicMock()
    handler(hass, connection, {"id": 2, "entry_id": predicted_entry.entry_id})
    [rows] = connection.send_result.call_args.args[1].values()
    # Per unit before tax in the currency, and the tax on it.
    assert [row[0] for row in rows] == [at(2026, 12, 2, 12, 15 * n).isoformat() for n in range(4)]
    assert rows[0][3] == pytest.approx(rows[0][2] * 0.255)
    assert result["known"][0][2]["energy"] == pytest.approx(energy(0.1))
    assert [row[0] for row in result["ahead"]] == [at(2026, 12, 2, h).isoformat() for h in (13, 14)]
    assert result["ahead"][0][2]["energy"] == pytest.approx(12.0 + 0.5 * 1.255)
    assert result["ahead"][0][2]["total"] == pytest.approx(12.0 + 0.5 * 1.255 + 4.0 * 1.255)
    assert [row[0] for row in result["predicted"]] == [row[0] for row in result["ahead"]]

    # The next hour's price comes out, and the source rewrites its prediction of it after that.
    known += quarters(at(2026, 12, 2, 13), [0.2] * 4)
    hass.states.async_set(SPOT, "0.1", {"prices_today": listed(known)})
    await hass.async_block_till_done()
    hass.states.async_set(PREDICTION, "12", {"forecast": listed(hours(at(2026, 12, 2, 12), [11.0, 20.0, 14.0]))})
    await hass.async_block_till_done()
    result = ask(hass, predicted_entry)
    assert [row[0] for row in result["ahead"]] == [at(2026, 12, 2, 14).isoformat()]
    totals = [row[2] for row in result["predicted"]]
    assert totals == pytest.approx([12.0 + 4.5 * 1.255, 14.0 + 4.5 * 1.255])


async def test_no_prediction_is_kept_while_the_known_prices_are_unread(
    hass: HomeAssistant, predicted_entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(at(2026, 12, 2, 12, 5))
    hass.states.async_set(SPOT, "0.1")
    hass.states.async_set(PREDICTION, "12", {"forecast": listed(hours(at(2026, 12, 2, 13), [12.0, 13.0]))})
    await setup(hass, predicted_entry)
    assert ask(hass, predicted_entry) == {"known": [], "ahead": [], "predicted": []}


async def test_prices_survive_a_reload(hass: HomeAssistant, predicted_entry: MockConfigEntry, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(at(2026, 12, 2, 12, 5))
    hass.states.async_set(SPOT, "0.1", {"prices_today": listed(quarters(at(2026, 12, 2, 12), [0.1] * 4))})
    hass.states.async_set(PREDICTION, "12", {"forecast": listed(hours(at(2026, 12, 2, 13), [12.0, 13.0]))})
    await setup(hass, predicted_entry)
    before = ask(hass, predicted_entry)
    hass.states.async_set(SPOT, "0.1")
    hass.states.async_remove(PREDICTION)
    assert await hass.config_entries.async_reload(predicted_entry.entry_id)
    await hass.async_block_till_done()
    after = ask(hass, predicted_entry)
    assert after["known"] == before["known"]
    assert after["predicted"] == before["predicted"]


async def test_a_prediction_is_shown_but_not_kept_after_a_restart_without_prices(
    hass: HomeAssistant, predicted_entry: MockConfigEntry, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to(at(2026, 12, 2, 12, 5))
    hass.states.async_set(SPOT, "0.1", {"prices_today": listed(quarters(at(2026, 12, 2, 12), [0.1] * 4))})
    hass.states.async_set(PREDICTION, "12", {"forecast": listed(hours(at(2026, 12, 2, 13), [12.0, 13.0]))})
    await setup(hass, predicted_entry)
    kept = ask(hass, predicted_entry)["predicted"]
    hass.states.async_set(SPOT, "0.1")
    hass.states.async_set(PREDICTION, "12", {"forecast": listed(hours(at(2026, 12, 2, 13), [22.0, 23.0]))})
    assert await hass.config_entries.async_reload(predicted_entry.entry_id)
    await hass.async_block_till_done()
    after = ask(hass, predicted_entry)
    assert after["predicted"] == kept
    assert [row[2]["energy"] for row in after["ahead"]] == pytest.approx([22.0 + 0.5 * 1.255, 23.0 + 0.5 * 1.255])

    # Once the known prices have ended, the hour under way is predicted too.
    freezer.move_to(at(2026, 12, 2, 13, 20))
    assert [row[0] for row in ask(hass, predicted_entry)["ahead"]] == [at(2026, 12, 2, h).isoformat() for h in (13, 14)]
