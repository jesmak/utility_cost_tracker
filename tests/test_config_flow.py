"""Setting up a site, its cost elements and its items."""

from __future__ import annotations

import pytest
import voluptuous as vol
from freezegun.api import FrozenDateTimeFactory
from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant.common import MockConfigEntry

from custom_components.utility_cost_tracker.const import DOMAIN

from .conftest import METER, SPOT

SITE = {
    "name": "Example home",
    "utility": "electricity",
    "consumption_entity": METER,
    "factor": 1,
    "periods": ["day"],
    "price_unit": "hundredths",
    "hundredth_symbol": "snt",
}


async def start_item(hass: HomeAssistant, entry: MockConfigEntry, kind: str) -> dict:
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "item"), context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.MENU
    return await hass.config_entries.subentries.async_configure(result["flow_id"], {"next_step_id": kind})


def created(entry: MockConfigEntry, title: str) -> dict:
    return dict(next(sub for sub in entry.subentries.values() if sub.title == title).data)


async def test_a_site_starts_with_its_utility_s_elements_in_the_user_s_language(hass: HomeAssistant) -> None:
    hass.config.language = "fi"
    hass.states.async_set(METER, "1000", {"unit_of_measurement": "kWh"})
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {**SITE, "periods": []})
    assert result["errors"] == {"periods": "no_periods"}
    result = await hass.config_entries.flow.async_configure(result["flow_id"], SITE)
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"] == {
        "utility": "electricity",
        "consumption_entity": METER,
        "factor": 1,
        "periods": ["day"],
        "price_unit": "hundredths",
        "hundredth_symbol": "snt",
        "unit": "kWh",
    }
    entry = result["result"]
    assert sorted((sub.subentry_type, sub.title, dict(sub.data)) for sub in entry.subentries.values()) == [
        ("element", "Energia", {"tax": 0, "income": False}),
        ("element", "Siirto", {"tax": 0, "income": False}),
    ]


async def test_district_heating_starts_with_energy_and_a_basic_fee(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {**SITE, "utility": "district_heating"})
    assert sorted(sub.title for sub in result["result"].subentries.values()) == ["Basic fee", "Energy"]


async def test_other_starts_with_one_generic_element(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {**SITE, "utility": "other"})
    assert [sub.title for sub in result["result"].subentries.values()] == ["Costs"]


async def test_reconfiguring_the_site(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    result = await entry.start_reconfigure_flow(hass)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {
            "utility": "water",
            "consumption_entity": METER,
            "factor": 0.5,
            "periods": ["year"],
            "price_unit": "currency",
            "hundredth_symbol": "",
        },
    )
    assert result["reason"] == "reconfigure_successful"
    assert entry.data["factor"] == 0.5
    assert entry.data["utility"] == "water"


async def test_an_item_needs_an_element(hass: HomeAssistant) -> None:
    entry = MockConfigEntry(domain=DOMAIN, data={"consumption_entity": METER, "periods": ["day"]})
    entry.add_to_hass(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "item"), context={"source": SOURCE_USER})
    assert result["reason"] == "no_elements"


async def test_an_element(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "element"), context={"source": SOURCE_USER})
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"name": "Water", "tax": 10, "income": False})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert created(entry, "Water") == {"tax": 10, "income": False}


async def test_a_sensor_item_that_includes_the_tax(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    result = await start_item(hass, entry, "sensor")
    fields = {"name": "Spot 2", "element": "energy", "price_entity": SPOT, "multiplier": 100, "addend": 0, "timing": "always", "factor": 1}
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**fields, "taxed": False, "includes_tax": True})
    assert result["errors"] == {"includes_tax": "includes_untaxed"}
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**fields, "taxed": True, "includes_tax": True})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert created(entry, "Spot 2") == {
        "kind": "sensor",
        **{k: v for k, v in fields.items() if k != "name"},
        "taxed": True,
        "includes_tax": True,
    }


async def test_a_predictions_settings_are_asked_once_its_sensor_is_chosen(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    fields = {
        "name": "Spot",
        "element": "energy",
        "price_entity": SPOT,
        "multiplier": 100,
        "addend": 0,
        "taxed": True,
        "includes_tax": False,
        "factor": 1,
    }
    predicted = {**fields, "timing": "window", "prediction_entity": "sensor.spot_prediction"}
    prediction = {"prediction_multiplier": 2, "prediction_includes_tax": True}
    window = {"start": "06:00:00", "end": "22:00:00"}
    result = await entry.start_subentry_reconfigure_flow(hass, "spot")
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], predicted)
    assert result["step_id"] == "prediction"
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], prediction)
    assert result["step_id"] == "window"
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], window)
    assert result["reason"] == "reconfigure_successful"
    await hass.async_block_till_done()
    saved = entry.subentries["spot"].data
    assert saved["prediction_entity"] == "sensor.spot_prediction"
    assert {key: saved[key] for key in prediction} == prediction

    # They are what the step starts from the next time.
    result = await entry.start_subentry_reconfigure_flow(hass, "spot")
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], predicted)
    assert {str(key): key.default() for key in result["data_schema"].schema} == prediction
    hass.config_entries.subentries.async_abort(result["flow_id"])

    # Emptying the sensor leaves nothing of it behind.
    result = await entry.start_subentry_reconfigure_flow(hass, "spot")
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**fields, "timing": "always"})
    assert result["reason"] == "reconfigure_successful"
    await hass.async_block_till_done()
    assert not [key for key in entry.subentries["spot"].data if key.startswith("prediction")]


async def test_an_item_in_a_time_window(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    result = await start_item(hass, entry, "constant")
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"],
        {
            "name": "Winter weekday",
            "element": "transfer",
            "price": 4.0,
            "taxed": True,
            "includes_tax": False,
            "timing": "window",
            "factor": 1,
        },
    )
    assert result["step_id"] == "window"
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"],
        {"start": "07:00:00", "end": "22:00:00", "weekdays": ["0", "1", "2", "3", "4", "5"], "months": ["11", "12", "1", "2", "3"]},
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert created(entry, "Winter weekday")["window"] == {
        "start": "07:00:00",
        "end": "22:00:00",
        "weekdays": [0, 1, 2, 3, 4, 5],
        "months": [11, 12, 1, 2, 3],
    }


async def test_a_fixed_fee_has_no_timing(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    result = await start_item(hass, entry, "fixed_fee")
    assert "timing" not in {str(key) for key in result["data_schema"].schema}
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"],
        {"name": "Monthly fee", "element": "energy", "price": 3.04, "fee_period": "month", "taxed": True, "includes_tax": True},
    )
    assert created(entry, "Monthly fee") == {
        "kind": "fixed_fee",
        "element": "energy",
        "price": 3.04,
        "fee_period": "month",
        "taxed": True,
        "includes_tax": True,
    }


async def test_reconfiguring_a_window_shows_it_and_leaving_it_drops_it(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    fields = {"name": "Day transfer", "element": "transfer", "price": 4.5, "taxed": True, "includes_tax": False, "factor": 1}
    result = await entry.start_subentry_reconfigure_flow(hass, "day")
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**fields, "timing": "window"})
    assert result["step_id"] == "window"
    defaults = {str(key): key.default() for key in result["data_schema"].schema}
    assert defaults == {"start": "07:00:00", "end": "22:00:00", "weekdays": [], "months": []}
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"start": "06:00:00", "end": "22:00:00"})
    assert result["reason"] == "reconfigure_successful"
    await hass.async_block_till_done()
    assert entry.subentries["day"].data["window"] == {"start": "06:00:00", "end": "22:00:00", "weekdays": [], "months": []}

    result = await entry.start_subentry_reconfigure_flow(hass, "day")
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**fields, "timing": "always"})
    assert result["reason"] == "reconfigure_successful"
    await hass.async_block_till_done()
    assert "window" not in entry.subentries["day"].data


async def test_a_new_price_needs_its_date_and_a_date_its_price(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    fields = {
        "name": "Grid transfer",
        "element": "transfer",
        "price": 2.0,
        "taxed": True,
        "includes_tax": False,
        "timing": "always",
        "factor": 1,
    }
    result = await start_item(hass, entry, "constant")
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**fields, "new_price": 3.0})
    assert result["errors"] == {"price_from": "dated_incomplete"}
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**fields, "price_from": "2027-01-01"})
    assert result["errors"] == {"new_price": "dated_incomplete"}
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**fields, "new_price": 0, "price_from": "2027-01-01"})
    await hass.async_block_till_done()
    assert created(entry, "Grid transfer")["new_price"] == 0
    assert created(entry, "Grid transfer")["price_from"] == "2027-01-01"


@pytest.mark.parametrize(
    ("price_from", "shown"),
    [("2027-01-01", (12, None, None)), ("2027-01-02", (12, None, None)), ("2027-01-03", (10, 12, "2027-01-03"))],
)
async def test_a_new_price_whose_day_has_come_is_shown_as_the_price(
    hass: HomeAssistant, entry: MockConfigEntry, freezer: FrozenDateTimeFactory, price_from: str, shown: tuple
) -> None:
    freezer.move_to("2027-01-02 12:00:00+02:00")
    entry.add_to_hass(hass)
    hass.config_entries.async_update_subentry(
        entry, entry.subentries["basic"], data={**entry.subentries["basic"].data, "new_price": 12, "price_from": price_from}
    )
    result = await entry.start_subentry_reconfigure_flow(hass, "basic")
    defaults = {str(key): key.default() for key in result["data_schema"].schema if isinstance(key, vol.Required)}
    suggested = {str(key): (key.description or {}).get("suggested_value") for key in result["data_schema"].schema}
    assert (defaults["price"], suggested["new_price"], suggested["price_from"]) == shown


async def test_hundredths_need_a_symbol(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {**SITE, "hundredth_symbol": " "})
    assert result["errors"] == {"hundredth_symbol": "no_symbol"}


async def test_electricity_production_starts_with_sold_energy_as_income_and_its_transfer_as_a_cost(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {**SITE, "utility": "electricity_production"})
    assert sorted((sub.title, dict(sub.data)) for sub in result["result"].subentries.values()) == [
        ("Production transfer", {"tax": 0, "income": False}),
        ("Sold energy", {"tax": 0, "income": True}),
    ]


async def test_an_element_can_be_made_income_and_back(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "element"), context={"source": SOURCE_USER})
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"name": "Sold energy", "tax": 0, "income": True})
    assert created(entry, "Sold energy") == {"tax": 0, "income": True}
    subentry = next(sub for sub in entry.subentries.values() if sub.title == "Sold energy")
    result = await entry.start_subentry_reconfigure_flow(hass, subentry.subentry_id)
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"name": "Sold energy", "tax": 0, "income": False})
    await hass.async_block_till_done()
    assert result["reason"] == "reconfigure_successful"
    assert created(entry, "Sold energy") == {"tax": 0, "income": False}
