"""The prices per unit for the coming slots, worked out from a spot price's forecast with the site's own items.

A price sensor's forecast is read from its attributes, recognised by their names as `ev_smart_charging` reads them,
so most price integrations and any template in that shape work without settings. The forecast is given in the same
shape, `prices_today` and `prices_tomorrow`, so whatever reads one of them reads ours too.
"""

from __future__ import annotations

from bisect import bisect_right
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import date, datetime, time, tzinfo
from typing import Any

from .tariff import KIND_SENSOR, Item, Ledger

# A pair of lists, today's and tomorrow's, or one list for both.
PAIRS = (("prices_today", "prices_tomorrow"), ("raw_today", "raw_tomorrow"), ("today_interval_prices", "tomorrow_interval_prices"))
SINGLES = ("prices", "data", "forecast")
START_KEYS = ("time", "start", "hour", "start_time", "datetime", "timestamp")
PRICE_KEYS = ("price", "value", "price_ct_per_kwh", "electricity_price")

TOTAL = "total"
TODAY = "prices_today"
TOMORROW = "prices_tomorrow"


@dataclass(frozen=True)
class Slot:
    start: datetime
    end: datetime
    price: float


@dataclass(frozen=True)
class PricedSlot:
    """A slot's price with tax, per element and in total, in the unit the site's prices are typed in."""

    start: datetime
    end: datetime
    prices: dict[str, float]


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
    """The price of the slot a moment is in. The slots are in order, and each is asked about often, so it isn't searched
    for from the start."""
    index = bisect_right(slots, moment, key=lambda slot: slot.start) - 1
    return slots[index].price if index >= 0 and moment < slots[index].end else None


def _priced(
    ledger: Ledger, slots: list[Slot], entered: Callable[[Item, datetime], float | None], scale: float, zone: tzinfo | None
) -> list[PricedSlot]:
    """The slots with the site's items priced in, each as it stands at its start, so a time window that begins inside a
    slot shows from the next one. A slot is left out where any price isn't known, as it can't be added up."""
    priced: list[PricedSlot] = []
    for slot in slots:
        # A source may give its times in another zone (Nord Pool's are in CET), and time windows are local.
        start = slot.start.astimezone(zone)
        prices = ledger.prices_at(start, lambda item, moment=start: entered(item, moment))  # type: ignore[misc]
        known = {key: round(price * scale, 5) for key, price in prices.items() if price is not None}
        if len(known) == len(prices):
            priced.append(PricedSlot(start, slot.end.astimezone(zone), known))
    return priced


def _sensor_items(ledger: Ledger) -> list[Item]:
    return [item for item in ledger.site.items if item.kind == KIND_SENSOR and item.price_entity]


def known_prices(ledger: Ledger, spot: Mapping[str, list[Slot]], scale: float, zone: tzinfo | None) -> list[PricedSlot]:
    """Every slot of the first sensor-priced item's forecast, priced (scale 100 for hundredths). A site with no
    sensor-priced item has none, as it has no slots to price."""
    items = _sensor_items(ledger)
    if not items or any(not spot.get(item.price_entity or "") for item in items):
        return []

    def entered(item: Item, moment: datetime) -> float | None:
        if item.kind != KIND_SENSOR:
            return item.entered_price(None, moment)
        return item.entered_price(_price_at(spot[item.price_entity or ""], moment), moment)

    return _priced(ledger, spot[items[0].price_entity or ""], entered, scale, zone)


def predicted_prices(
    ledger: Ledger, predictions: Mapping[str, list[Slot]], after: datetime, now: datetime, scale: float, zone: tzinfo | None
) -> list[PricedSlot]:
    """The slots predicted from a moment on that haven't ended, priced. An item's prediction is turned into what its price
    would be as entered, so the addition and the tax are the item's own."""
    items = [item for item in _sensor_items(ledger) if predictions.get(item.prediction_entity or "")]
    if not items:
        return []

    def entered(item: Item, moment: datetime) -> float | None:
        if item.kind != KIND_SENSOR:
            return item.entered_price(None, moment)
        predicted = _price_at(predictions.get(item.prediction_entity or "", []), moment)
        if predicted is None:
            return None
        price = predicted * item.prediction_multiplier
        if item.prediction_includes_tax != item.includes_tax:
            tax = 1 + ledger.site.tax_rate(item)
            price = price / tax if item.prediction_includes_tax else price * tax
        return price + item.addend

    slots = [slot for slot in predictions[items[0].prediction_entity or ""] if slot.start >= after and slot.end > now]
    return _priced(ledger, slots, entered, scale, zone)


def item_prices(
    ledger: Ledger, spot: Mapping[str, list[Slot]], after: datetime, zone: tzinfo | None
) -> dict[str, list[tuple[Slot, float]]]:
    """Each sensor-priced item's coming slots, each with what a unit of the site's own meter costs in it, in the currency:
    the slot's price is before tax, and the tax comes with it. An item with a meter of its own has none, as its consumption isn't
    in the history."""
    site = ledger.site
    result: dict[str, list[tuple[Slot, float]]] = {}
    for item in _sensor_items(ledger):
        slots = [slot for slot in spot.get(item.price_entity or "", []) if slot.end > after]
        if item.consumption_entity or not slots:
            continue
        result[item.item_id] = priced = []
        for slot in slots:
            start = slot.start.astimezone(zone)
            entered = item.entered_price(slot.price, start) if site.applies(item, start) else 0.0
            amount = site.before_tax(item, entered or 0.0) * site.consumption_factor(item)
            priced.append((Slot(start, slot.end.astimezone(zone), amount), amount * site.tax_rate(item)))
    return result


def forecast(slots: list[PricedSlot], keys: list[str], today: date) -> dict[str, dict[str, list[dict[str, Any]]]]:
    """Each element's price and the total, all of today's and tomorrow's, in the attributes' shape."""
    result: dict[str, dict[str, list[dict[str, Any]]]] = {key: {TODAY: [], TOMORROW: []} for key in keys}
    tomorrow = date.fromordinal(today.toordinal() + 1)
    for slot in slots:
        day = slot.start.date()
        # Today's first slot may have started before midnight.
        if slot.end <= datetime.combine(today, time(), slot.start.tzinfo) or day > tomorrow:
            continue
        bucket = TOMORROW if day == tomorrow else TODAY
        for key in keys:
            result[key][bucket].append({"time": slot.start.isoformat(), "price": slot.prices[key]})
    return result
