"""The bill's arithmetic, free of Home Assistant: prices, time windows, periods, and the running totals of a site.

A site's bill is made of cost elements, each with a tax rate, and each element of items: unit prices (a price per unit
of consumption) or fixed fees. An element can be income instead of a cost, such as produced energy sold to the grid.
Its amounts are kept positive like any other's, and the site's totals subtract them. Every amount is kept before tax,
per item and per followed period, with the tax on it at the rate in force when it was counted, so a changed rate
doesn't rewrite what was already counted.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from typing import Any

PERIODS = ("hour", "day", "week", "month", "year")
FEE_PERIODS = ("day", "month", "year")

KIND_CONSTANT = "constant"
KIND_SENSOR = "sensor"
KIND_FIXED_FEE = "fixed_fee"
UNIT_KINDS = (KIND_CONSTANT, KIND_SENSOR)

TIME_ALWAYS = "always"
TIME_WINDOW = "window"
TIME_OTHER = "other_times"

# A drop of more than this share of the previous reading is a meter reset. A smaller one is jitter and is ignored.
RESET_DROP = 0.1


def period_start(period: str, moment: datetime) -> datetime:
    """The start of the period that contains the moment, in the moment's own time zone."""
    if period == "hour":
        return moment.replace(minute=0, second=0, microsecond=0)
    day = moment.replace(hour=0, minute=0, second=0, microsecond=0)
    if period == "day":
        return day
    if period == "week":
        monday = day.date() - timedelta(days=day.weekday())
        return day.replace(year=monday.year, month=monday.month, day=monday.day)
    if period == "month":
        return day.replace(day=1)
    if period == "year":
        return day.replace(month=1, day=1)
    raise ValueError(f"Unknown period {period}")


def covers(period: str, fee_period: str) -> bool:
    """Whether a fee charged per fee_period shows in the totals of period: only in its own period and longer ones."""
    return PERIODS.index(period) >= PERIODS.index(fee_period)


@dataclass(frozen=True)
class Window:
    """When an item applies. Empty weekdays (0 is Monday) or months mean all of them."""

    start: time
    end: time
    weekdays: frozenset[int] = frozenset()
    months: frozenset[int] = frozenset()

    def matches(self, moment: datetime) -> bool:
        if self.weekdays and moment.weekday() not in self.weekdays:
            return False
        if self.months and moment.month not in self.months:
            return False
        now = moment.time()
        if self.start == self.end:
            return True
        if self.start < self.end:
            return self.start <= now < self.end
        return now >= self.start or now < self.end


@dataclass(frozen=True)
class Item:
    """One line of the bill, its price in the site's price unit as entered."""

    item_id: str
    element_id: str
    kind: str
    price: float = 0.0
    price_entity: str | None = None
    multiplier: float = 1.0
    addend: float = 0.0
    prediction_entity: str | None = None
    prediction_multiplier: float = 1.0
    prediction_includes_tax: bool = False
    taxed: bool = True
    includes_tax: bool = False
    timing: str = TIME_ALWAYS
    window: Window | None = None
    consumption_entity: str | None = None
    factor: float = 1.0
    fee_period: str = "month"
    # A constant price or a fee entered ahead of time, in force from the start of its local day on.
    new_price: float | None = None
    price_from: date | None = None

    def entered_price(self, sensor_price: float | None, moment: datetime) -> float | None:
        """The price per unit or the fee as entered, in force at the moment, or None when a sensor's price isn't known."""
        if self.kind == KIND_SENSOR:
            return None if sensor_price is None else sensor_price * self.multiplier + self.addend
        return self.price_at(moment)

    def price_at(self, moment: datetime) -> float:
        """A constant price or a fee as entered, in force at the moment."""
        if self.new_price is not None and self.price_from is not None and moment.date() >= self.price_from:
            return self.new_price
        return self.price


@dataclass(frozen=True)
class Element:
    element_id: str
    tax: float = 0.0
    income: bool = False


@dataclass(frozen=True)
class Site:
    consumption_entity: str
    periods: tuple[str, ...]
    factor: float = 1.0
    # Prices per unit are entered in the currency's hundredths (cents or öre per kWh) when this is 0.01.
    scale: float = 1.0
    elements: tuple[Element, ...] = ()
    items: tuple[Item, ...] = ()

    def source_of(self, item: Item) -> str:
        return item.consumption_entity or self.consumption_entity

    def sources(self) -> set[str]:
        return {self.source_of(item) for item in self.items if item.kind in UNIT_KINDS}

    def consumption_factor(self, item: Item) -> float:
        """The factor from the source's reading to the units the item is priced in."""
        site_factor = self.factor if item.consumption_entity is None else 1.0
        return site_factor * item.factor

    def tax_rate(self, item: Item) -> float:
        """The share of tax on the item's price before tax, 0 for an untaxed item."""
        if not item.taxed:
            return 0.0
        element = next(element for element in self.elements if element.element_id == item.element_id)
        return element.tax / 100

    def before_tax(self, item: Item, price: float) -> float:
        """The entered price as currency before tax. A fixed fee is always entered in the currency."""
        if item.kind in UNIT_KINDS:
            price *= self.scale
        return price / (1 + self.tax_rate(item)) if item.includes_tax else price

    def applies(self, item: Item, moment: datetime) -> bool:
        """Whether a unit price is in force: always, in its window, or when no windowed item of its element is."""
        if item.timing == TIME_WINDOW:
            return item.window is not None and item.window.matches(moment)
        if item.timing == TIME_OTHER:
            return not any(
                other.element_id == item.element_id and other.timing == TIME_WINDOW and self.applies(other, moment) for other in self.items
            )
        return True


@dataclass
class Totals:
    """A period's totals in the currency, from the items' amounts before tax and the tax counted on them."""

    items: dict[str, float]
    elements: dict[str, dict[str, float]]
    tax: float
    total: float


@dataclass(frozen=True)
class HourSums:
    """What a site had counted in all by the end of an hour: each item before tax, its tax, and the consumption."""

    start: datetime
    amounts: dict[str, float]
    taxes: dict[str, float]
    consumed: float


@dataclass
class Ledger:
    """The running totals of one site, and what it needs to remember to continue them after a restart."""

    site: Site
    readings: dict[str, float] = field(default_factory=dict)
    starts: dict[str, datetime] = field(default_factory=dict)
    amounts: dict[str, dict[str, float]] = field(default_factory=dict)
    taxes: dict[str, dict[str, float]] = field(default_factory=dict)
    charged: dict[str, str] = field(default_factory=dict)
    prices: dict[str, float] = field(default_factory=dict)
    # The site's own meter's consumption per followed period, in the meter's unit.
    used: dict[str, float] = field(default_factory=dict)
    # Running sums since the site was added, which never start over: the long-term statistics are written from them.
    sums: dict[str, float] = field(default_factory=dict)
    tax_sums: dict[str, float] = field(default_factory=dict)
    consumed: float = 0.0
    # The hour the running sums began in, which is where the site's history starts.
    since: datetime | None = None
    hour: datetime | None = None
    # The hours that have ended since they were last collected. Not stored: a lost one only moves its amounts to the
    # next hour's row, as the sums run on.
    closed: list[HourSums] = field(default_factory=list)

    def roll(self, moment: datetime) -> bool:
        """Start new periods and charge the fees due at the moment. Returns whether anything changed."""
        changed = False
        hour = period_start("hour", moment)
        if self.since is None:
            self.since = hour
        if self.hour is None:
            self.hour = hour
        elif self.hour.astimezone(UTC) != hour.astimezone(UTC):
            # Before the fees of a period that starts now, so they land in its first hour.
            self.closed.append(HourSums(self.hour, dict(self.sums), dict(self.tax_sums), self.consumed))
            self.hour = hour
            changed = True
        for period in self.site.periods:
            start = period_start(period, moment)
            previous = self.starts.get(period)
            # Compared in UTC: within one time zone Python ignores fold, so the hour repeated when summer time ends
            # would otherwise equal the first one.
            if previous is None or previous.astimezone(UTC) != start.astimezone(UTC):
                self.starts[period] = start
                self.amounts[period] = {}
                self.taxes[period] = {}
                self.used[period] = 0.0
                changed = True
        for item in self.site.items:
            if item.kind != KIND_FIXED_FEE:
                continue
            start = period_start(item.fee_period, moment)
            due = start.isoformat()
            if self.charged.get(item.item_id) == due:
                continue
            self.charged[item.item_id] = due
            self._add(
                item,
                # Priced at its period's start, not now, as the first roll of a period may come late.
                self.site.before_tax(item, item.price_at(start)),
                [period for period in self.site.periods if covers(period, item.fee_period)],
            )
            changed = True
        return changed

    def read(self, source: str, value: float, moment: datetime, sensor_prices: Callable[[Item], float | None]) -> bool:
        """Count a new reading of a consumption source. Returns whether any amount changed."""
        previous = self.readings.get(source)
        if previous is not None and value < previous and value >= previous * (1 - RESET_DROP):
            return False
        self.readings[source] = value
        if previous is None:
            return False
        delta = value if value < previous else value - previous
        if delta == 0:
            return False
        self.roll(moment)
        if source == self.site.consumption_entity:
            self.consumed += delta
            for period in self.site.periods:
                self.used[period] = self.used.get(period, 0.0) + delta
        changed = False
        for item in self.site.items:
            if item.kind not in UNIT_KINDS or self.site.source_of(item) != source or not self.site.applies(item, moment):
                continue
            price = self.price_of(item, sensor_prices, moment)
            if price is None:
                continue
            self._add(item, delta * self.site.consumption_factor(item) * self.site.before_tax(item, price), self.site.periods)
            changed = True
        return changed

    def price_of(self, item: Item, sensor_prices: Callable[[Item], float | None], moment: datetime) -> float | None:
        """An item's price as entered, falling back to a sensor's last known price while the sensor has none."""
        sensor_price = None
        if item.kind == KIND_SENSOR:
            sensor_price = sensor_prices(item)
            if sensor_price is None:
                sensor_price = self.prices.get(item.item_id)
            else:
                self.prices[item.item_id] = sensor_price
        return item.entered_price(sensor_price, moment)

    def totals(self, period: str) -> Totals:
        amounts = self.amounts.get(period, {})
        taxes = self.taxes.get(period, {})
        items = {item.item_id: amounts.get(item.item_id, 0.0) for item in self.site.items}
        elements: dict[str, dict[str, float]] = {}
        for element in self.site.elements:
            members = [item for item in self.site.items if item.element_id == element.element_id]
            usage = [item for item in members if item.kind in UNIT_KINDS]
            usage_before_tax = sum(items[item.item_id] for item in usage)
            usage_tax = sum(taxes.get(item.item_id, 0.0) for item in usage)
            tax = sum(taxes.get(item.item_id, 0.0) for item in members)
            elements[element.element_id] = {
                "usage": usage_before_tax,
                "usage_with_tax": usage_before_tax + usage_tax,
                "tax": tax,
                "total": sum(items[item.item_id] for item in members) + tax,
            }
        signs = {element.element_id: -1 if element.income else 1 for element in self.site.elements}
        tax = sum(signs[element_id] * values["tax"] for element_id, values in elements.items())
        total = sum(signs[element_id] * values["total"] for element_id, values in elements.items())
        return Totals(items=items, elements=elements, tax=tax, total=total)

    def current_prices(self, moment: datetime, sensor_prices: Callable[[Item], float | None]) -> dict[str, float | None]:
        """The price per unit now, with tax, per element and as "total", in the currency."""
        return self.prices_at(moment, lambda item: self.price_of(item, sensor_prices, moment))

    def prices_at(self, moment: datetime, entered: Callable[[Item], float | None]) -> dict[str, float | None]:
        """The price per unit at a moment, with tax, per element and as "total", from each item's price as entered.

        A cost element's price is that of the site's own meter. An income element's is what it pays per unit of the
        meters its items read, as those are usually a meter of their own, and it is left out of the total, which is what
        the site's own meter costs. An element whose price can't be known (a sensor without a price yet) is None, and so
        is the total when it is a cost element. Nothing is stored, so a forecast can ask about any moment.
        """
        prices: dict[str, float | None] = {}
        for element in self.site.elements:
            price: float | None = 0.0
            for item in self.site.items:
                if item.element_id != element.element_id or item.kind not in UNIT_KINDS:
                    continue
                if item.consumption_entity and not element.income:
                    continue
                if not self.site.applies(item, moment):
                    continue
                price_entered = entered(item)
                if price_entered is None or price is None:
                    price = None
                    continue
                unit = self.site.before_tax(item, price_entered) * (1 + self.site.tax_rate(item))
                price += unit * self.site.consumption_factor(item)
            prices[element.element_id] = price
        values = [prices[element.element_id] for element in self.site.elements if not element.income]
        prices["total"] = None if None in values else sum(value for value in values if value is not None)
        return prices

    def _add(self, item: Item, amount: float, periods: Iterable[str]) -> None:
        """Add an amount before tax, and the tax on it at the rate in force now, to the periods and the running sums."""
        tax = amount * self.site.tax_rate(item)
        self.sums[item.item_id] = self.sums.get(item.item_id, 0.0) + amount
        self.tax_sums[item.item_id] = self.tax_sums.get(item.item_id, 0.0) + tax
        for period in periods:
            amounts = self.amounts.setdefault(period, {})
            amounts[item.item_id] = amounts.get(item.item_id, 0.0) + amount
            taxes = self.taxes.setdefault(period, {})
            taxes[item.item_id] = taxes.get(item.item_id, 0.0) + tax

    def dump(self) -> dict[str, Any]:
        return {
            "readings": self.readings,
            "starts": {period: start.isoformat() for period, start in self.starts.items()},
            "amounts": self.amounts,
            "taxes": self.taxes,
            "charged": self.charged,
            "prices": self.prices,
            "used": self.used,
            "sums": self.sums,
            "tax_sums": self.tax_sums,
            "consumed": self.consumed,
            "since": self.since.isoformat() if self.since else None,
            "hour": self.hour.isoformat() if self.hour else None,
        }

    def load(self, data: dict[str, Any], known_items: Iterable[str]) -> None:
        """Continue from stored totals. Amounts of items no longer in the site are dropped."""
        known = set(known_items)
        self.readings = {source: float(value) for source, value in data.get("readings", {}).items()}
        self.starts = {period: datetime.fromisoformat(start) for period, start in data.get("starts", {}).items()}
        self.amounts = {
            period: {item_id: float(amount) for item_id, amount in amounts.items() if item_id in known}
            for period, amounts in data.get("amounts", {}).items()
        }
        self.taxes = {
            period: {item_id: float(tax) for item_id, tax in taxes.items() if item_id in known}
            for period, taxes in data.get("taxes", {}).items()
        }
        self.charged = {item_id: due for item_id, due in data.get("charged", {}).items() if item_id in known}
        self.prices = {item_id: float(price) for item_id, price in data.get("prices", {}).items() if item_id in known}
        self.used = {period: float(used) for period, used in data.get("used", {}).items() if period in self.site.periods}
        self.sums = {item_id: float(amount) for item_id, amount in data.get("sums", {}).items() if item_id in known}
        self.tax_sums = {item_id: float(tax) for item_id, tax in data.get("tax_sums", {}).items() if item_id in known}
        self.consumed = float(data.get("consumed", 0.0))
        self.since = datetime.fromisoformat(data["since"]) if data.get("since") else None
        self.hour = datetime.fromisoformat(data["hour"]) if data.get("hour") else None
