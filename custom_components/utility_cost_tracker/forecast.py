"""The prices per unit for the coming slots, worked out from a spot price's forecast with the site's own items.

A price sensor's forecast is read from its attributes, recognised by their names as `ev_smart_charging` reads them,
so most price integrations and any template in that shape work without settings. The forecast is given in the same
shape, `prices_today` and `prices_tomorrow`, so whatever reads one of them reads ours too.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime, time
from typing import Any

from .tariff import KIND_SENSOR, Item, Ledger

# A pair of lists, today's and tomorrow's, or one list for both.
PAIRS = (("prices_today", "prices_tomorrow"), ("raw_today", "raw_tomorrow"), ("today_interval_prices", "tomorrow_interval_prices"))
SINGLES = ("prices", "data", "forecast")
START_KEYS = ("time", "start", "hour", "start_time", "datetime")
PRICE_KEYS = ("price", "value", "price_ct_per_kwh", "electricity_price")

TODAY = "prices_today"
TOMORROW = "prices_tomorrow"


@dataclass(frozen=True)
class Slot:
    start: datetime
    end: datetime
    price: float


def _moment(value: Any) -> datetime | None:
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value)
        except ValueError:
            return None
    # A time without its offset can't be placed, as the sensor's zone isn't known.
    if not isinstance(value, datetime) or value.tzinfo is None:
        return None
    return value


def slots_of_entries(entries: list[tuple[datetime, datetime | None, float]]) -> list[Slot]:
    """Slots from starts, ends where known, and prices. A slot without an end lasts until the next one starts, and the
    last such one as long as the one before it."""
    entries = sorted(entries, key=lambda entry: entry[0])
    slots: list[Slot] = []
    for index, (start, end, price) in enumerate(entries):
        if end is None:
            if index + 1 < len(entries):
                end = entries[index + 1][0]
            elif slots:
                end = start + (slots[-1].end - slots[-1].start)
            else:
                continue
        slots.append(Slot(start, end, price))
    return slots


def slots_of(attributes: Mapping[str, Any]) -> list[Slot] | None:
    """The price sensor's forecast from its attributes, or None when it carries none in a known shape."""
    lists: list[Any] | None = None
    for today, tomorrow in PAIRS:
        if today in attributes:
            lists = [attributes.get(today), attributes.get(tomorrow)]
            break
    else:
        lists = next(([attributes[name]] for name in SINGLES if name in attributes), None)
    if lists is None:
        return None
    entries: list[tuple[datetime, datetime | None, float]] = []
    for prices in lists:
        if not isinstance(prices, list):
            continue
        for price in prices:
            if not isinstance(price, Mapping):
                return None
            start_key = next((key for key in START_KEYS if key in price), None)
            price_key = next((key for key in PRICE_KEYS if key in price), None)
            if start_key is None or price_key is None:
                return None
            start = _moment(price[start_key])
            if start is None or not isinstance(price[price_key], int | float):
                return None
            entries.append((start, _moment(price.get("end")), float(price[price_key])))
    return slots_of_entries(entries)


def _price_at(slots: list[Slot], moment: datetime) -> float | None:
    return next((slot.price for slot in slots if slot.start <= moment < slot.end), None)


def forecast(
    ledger: Ledger, spot: Mapping[str, list[Slot]], now: datetime, scale: float, today: date
) -> dict[str, dict[str, list[dict[str, Any]]]]:
    """Each element's price and the total, all of today's and tomorrow's, in the unit the site's prices are typed in
    (scale 100 for hundredths).

    The slots are those of the first sensor-priced item's forecast, and each is priced as it stands at its start, so a
    time window that begins inside a slot shows from the next one. A slot is left out where any sensor has no price, as
    a price that isn't known can't be added up. A site with no sensor-priced item has no forecast, as its prices change
    only with its time windows.
    """
    sensor_items = [item for item in ledger.site.items if item.kind == KIND_SENSOR and item.price_entity]
    keys = [element.element_id for element in ledger.site.elements] + ["total"]
    result: dict[str, dict[str, list[dict[str, Any]]]] = {key: {TODAY: [], TOMORROW: []} for key in keys}
    if not sensor_items or any(not spot.get(item.price_entity or "") for item in sensor_items):
        return result
    midnight = datetime.combine(today, time(), now.tzinfo)
    tomorrow = date.fromordinal(today.toordinal() + 1)
    for slot in spot[sensor_items[0].price_entity or ""]:
        if slot.end <= midnight:
            continue
        # A source may give its times in another zone (Nord Pool's are in CET), and time windows are local.
        start = slot.start.astimezone(now.tzinfo)

        def entered(item: Item, moment: datetime = start) -> float | None:
            if item.kind != KIND_SENSOR:
                return item.entered_price(None)
            return item.entered_price(_price_at(spot[item.price_entity or ""], moment))

        prices = ledger.prices_at(start, entered)
        if any(prices[key] is None for key in keys):
            continue
        bucket = TODAY if start.date() <= today else TOMORROW if start.date() == tomorrow else None
        if bucket is None:
            break
        for key in keys:
            result[key][bucket].append({"time": start.isoformat(), "price": round((prices[key] or 0.0) * scale, 5)})
    return result
