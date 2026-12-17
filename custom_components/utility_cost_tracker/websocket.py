"""The websocket commands the cards read a site with: its structure and what each followed period has counted so far,
and its prices by slot."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant, callback

from .const import CONF_UTILITY, DOMAIN
from .forecast import PricedSlot
from .history import CONSUMPTION, COST, TAX, async_removed, statistic_id
from .tariff import KIND_FIXED_FEE


@callback
def async_register(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, ws_site)
    websocket_api.async_register_command(hass, ws_prices)
    websocket_api.async_register_command(hass, ws_item_prices)


def _site_entry(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> ConfigEntry | None:
    entry = hass.config_entries.async_get_entry(msg["entry_id"])
    if entry is None or entry.domain != DOMAIN:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "No such site")
        return None
    if entry.state is not ConfigEntryState.LOADED:
        # Such as while Home Assistant starts. The cards then say that the site is unavailable, not that it is gone.
        connection.send_error(msg["id"], "not_loaded", "The site isn't loaded")
        return None
    return entry


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/site", vol.Required("entry_id"): str})
@websocket_api.async_response
async def ws_site(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (entry := _site_entry(hass, connection, msg)) is None:
        return
    tracker = entry.runtime_data
    if tracker.removed is None:
        tracker.removed = await async_removed(hass, entry, (item.item_id for item in tracker.site.items))
    site, ledger = tracker.site, tracker.ledger
    # The running hour is in no statistics until it ends, so the current periods come from the ledger.
    periods = {
        period: {
            "start": ledger.starts[period].isoformat(),
            "consumption": ledger.used.get(period, 0.0),
            "items": {
                item.item_id: {
                    "amount": ledger.amounts.get(period, {}).get(item.item_id, 0.0),
                    "tax": ledger.taxes.get(period, {}).get(item.item_id, 0.0),
                }
                for item in site.items
            },
        }
        for period in site.periods
    }
    connection.send_result(
        msg["id"],
        {
            "name": entry.title,
            "utility": entry.data.get(CONF_UTILITY),
            "currency": hass.config.currency,
            "unit": tracker.meter_unit(),
            "price_unit": tracker.price_unit(),
            # How many of the price unit make one of the currency.
            "price_scale": round(1 / site.scale),
            "elements": [
                {
                    "id": element.element_id,
                    "name": entry.subentries[element.element_id].title,
                    "tax": element.tax,
                    "income": element.income,
                }
                for element in site.elements
            ],
            "items": [
                {
                    "id": item.item_id,
                    "element": item.element_id,
                    "name": entry.subentries[item.item_id].title,
                    "kind": item.kind,
                    "fee_period": item.fee_period if item.kind == KIND_FIXED_FEE else None,
                    "cost_statistic": statistic_id(entry, item.item_id, COST),
                    "tax_statistic": statistic_id(entry, item.item_id, TAX),
                }
                for item in site.items
            ],
            # Items removed since, whose history is still in the earlier periods.
            "removed": tracker.removed,
            "consumption_statistic": statistic_id(entry, CONSUMPTION),
            # The meter's own statistics are finer than the hourly ones written here, for as long as the recorder keeps them.
            "meter": {"entity": site.consumption_entity},
            "periods": periods,
            # The statistics' running sums as they are now, and the hour they began in. A sum less the last one written
            # is what the running hour holds.
            "since": ledger.since.isoformat() if ledger.since else None,
            "sums": {
                item.item_id: {"amount": ledger.sums.get(item.item_id, 0.0), "tax": ledger.tax_sums.get(item.item_id, 0.0)}
                for item in site.items
            },
            "consumed": ledger.consumed,
            "prices": tracker.shown_prices(),
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/prices", vol.Required("entry_id"): str})
@callback
def ws_prices(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The site's prices by slot: those known, past ones included, those predicted ahead, and what was predicted."""
    if (entry := _site_entry(hass, connection, msg)) is None:
        return
    tracker = entry.runtime_data

    def rows(slots: list[PricedSlot]) -> list[list[Any]]:
        return [[slot.start.isoformat(), slot.end.isoformat(), slot.prices] for slot in slots]

    connection.send_result(
        msg["id"],
        {
            "known": rows(tracker.prices.slots()),
            "ahead": rows(tracker.predicted()),
            # The total predicted for each slot, as last seen before its price came out.
            "predicted": tracker.prices.predictions(),
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/item_prices", vol.Required("entry_id"): str})
@callback
def ws_item_prices(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The sensor-priced items' known prices from now on, per unit of the site's meter: before tax, and the tax."""
    if (entry := _site_entry(hass, connection, msg)) is None:
        return
    connection.send_result(
        msg["id"],
        {
            item_id: [[slot.start.isoformat(), slot.end.isoformat(), slot.price, tax] for slot, tax in slots]
            for item_id, slots in entry.runtime_data.item_prices().items()
        },
    )
