"""A site's ledger in Home Assistant: the meters it listens to, the clock, and the storage it continues from."""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import date, datetime, time, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import CALLBACK_TYPE, CoreState, Event, EventStateChangedData, HomeAssistant, State, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_change
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .cheapest import Cheapest, Search, cheapest, total_slots
from .const import (
    CONF_ADDEND,
    CONF_CONSUMPTION_ENTITY,
    CONF_ELEMENT,
    CONF_END,
    CONF_FACTOR,
    CONF_FEE_PERIOD,
    CONF_HOURS,
    CONF_HUNDREDTH_SYMBOL,
    CONF_IN_A_ROW,
    CONF_INCLUDES_TAX,
    CONF_INCOME,
    CONF_KIND,
    CONF_MONTHS,
    CONF_MULTIPLIER,
    CONF_NEW_PRICE,
    CONF_PERIODS,
    CONF_PREDICTION_ENTITY,
    CONF_PREDICTION_INCLUDES_TAX,
    CONF_PREDICTION_MULTIPLIER,
    CONF_PRICE,
    CONF_PRICE_ENTITY,
    CONF_PRICE_FROM,
    CONF_PRICE_UNIT,
    CONF_START,
    CONF_TAX,
    CONF_TAXED,
    CONF_TIMING,
    CONF_UNIT,
    CONF_WEEKDAYS,
    CONF_WINDOW,
    DEFAULT_HUNDREDTH_SYMBOL,
    DOMAIN,
    STORAGE_VERSION,
    SUBENTRY_CHEAPEST,
    SUBENTRY_ELEMENT,
    SUBENTRY_ITEM,
)
from .forecast import PricedSlot, Slot, forecast, item_prices, known_prices, predicted_prices, slots_of, slots_of_entries
from .history import async_write
from .prices import PriceHistory
from .tariff import PERIODS, TIME_ALWAYS, Element, Item, Ledger, Site, Window

_LOGGER = logging.getLogger(__name__)

# Saving is delayed so a meter that reports every few seconds doesn't write the disk as often. Readings and amounts
# are saved together, so whatever a crash loses is counted again from the stored reading, not lost or doubled.
SAVE_DELAY = 30

# Home Assistant's own Nord Pool integration gives its prices only through an action, with its days in Oslo time,
# and in the currency per MWh where its sensors are per kWh. Its sensors' unique ids are "<area>-<key>". Checked
# against Home Assistant 2026.11.3's nordpool on 2026-12-02.
NORDPOOL = "nordpool"
NORDPOOL_ZONE = dt_util.get_time_zone("Europe/Oslo")
# The hour in Nord Pool's zone from which tomorrow's prices may be out, and how many minutes apart they are looked for.
NORDPOOL_PUBLISHES = 13
NORDPOOL_EVERY = 15
NORDPOOL_PER_UNIT = 1000


def number(state: State | None) -> float | None:
    if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
        return None
    try:
        return float(state.state)
    except ValueError:
        return None


def window_of(data: dict[str, Any] | None) -> Window | None:
    if not data:
        return None
    return Window(
        start=time.fromisoformat(data[CONF_START]),
        end=time.fromisoformat(data[CONF_END]),
        weekdays=frozenset(int(day) for day in data.get(CONF_WEEKDAYS, [])),
        months=frozenset(int(month) for month in data.get(CONF_MONTHS, [])),
    )


def site_of(entry: ConfigEntry) -> Site:
    elements = tuple(
        Element(subentry.subentry_id, float(subentry.data.get(CONF_TAX, 0)), bool(subentry.data.get(CONF_INCOME, False)))
        for subentry in entry.subentries.values()
        if subentry.subentry_type == SUBENTRY_ELEMENT
    )
    element_ids = {element.element_id for element in elements}
    items = tuple(
        Item(
            item_id=subentry.subentry_id,
            element_id=subentry.data[CONF_ELEMENT],
            kind=subentry.data[CONF_KIND],
            price=float(subentry.data.get(CONF_PRICE, 0)),
            price_entity=subentry.data.get(CONF_PRICE_ENTITY),
            multiplier=float(subentry.data.get(CONF_MULTIPLIER, 1)),
            addend=float(subentry.data.get(CONF_ADDEND, 0)),
            prediction_entity=subentry.data.get(CONF_PREDICTION_ENTITY) or None,
            prediction_multiplier=float(subentry.data.get(CONF_PREDICTION_MULTIPLIER, 1)),
            prediction_includes_tax=bool(subentry.data.get(CONF_PREDICTION_INCLUDES_TAX, False)),
            taxed=bool(subentry.data.get(CONF_TAXED, True)),
            includes_tax=bool(subentry.data.get(CONF_INCLUDES_TAX, False)),
            timing=subentry.data.get(CONF_TIMING, TIME_ALWAYS),
            window=window_of(subentry.data.get(CONF_WINDOW)),
            consumption_entity=subentry.data.get(CONF_CONSUMPTION_ENTITY) or None,
            factor=float(subentry.data.get(CONF_FACTOR, 1)),
            fee_period=subentry.data.get(CONF_FEE_PERIOD, "month"),
            new_price=float(new_price) if (new_price := subentry.data.get(CONF_NEW_PRICE)) is not None else None,
            price_from=date.fromisoformat(price_from) if (price_from := subentry.data.get(CONF_PRICE_FROM)) else None,
        )
        for subentry in entry.subentries.values()
        # An item whose element was removed is left out, and its totals so far are dropped at the next save.
        if subentry.subentry_type == SUBENTRY_ITEM and subentry.data.get(CONF_ELEMENT) in element_ids
    )
    periods = tuple(period for period in PERIODS if period in entry.data[CONF_PERIODS])
    return Site(
        consumption_entity=entry.data[CONF_CONSUMPTION_ENTITY],
        periods=periods,
        factor=float(entry.data.get(CONF_FACTOR, 1)),
        scale=0.01 if entry.data.get(CONF_PRICE_UNIT) == "hundredths" else 1.0,
        elements=elements,
        items=items,
    )


def searches_of(entry: ConfigEntry) -> dict[str, Search]:
    return {
        subentry.subentry_id: Search(
            length=timedelta(hours=subentry.data[CONF_HOURS]),
            start=time.fromisoformat(subentry.data[CONF_START]),
            end=time.fromisoformat(subentry.data[CONF_END]),
            in_a_row=subentry.data[CONF_IN_A_ROW],
        )
        for subentry in entry.subentries.values()
        if subentry.subentry_type == SUBENTRY_CHEAPEST
    }


class Tracker:
    """Keeps one site's ledger up to date and tells its sensors when it changes."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.ledger = Ledger(site_of(entry))
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}")
        self.prices = PriceHistory()
        self._prices_store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}.prices")
        # What the cheapest hours are looked for by, and the total prices they are chosen from. Those are the kept ones, which
        # still have the hours before midnight of a window that runs over it.
        self.searches = searches_of(entry)
        self._totals: list[Slot] = []
        self._saves_waiting: set[Store[dict[str, Any]]] = set()
        self._listeners: list[Callable[[], None]] = []
        self._clock_listeners: list[Callable[[], None]] = []
        self._unsubscribe: list[CALLBACK_TYPE] = []
        # The removed items with statistics, looked up once, as removing an item reloads the site.
        self.removed: list[dict[str, str]] | None = None
        # Each price sensor's forecast, kept through a failed fetch, as the prices it has are still right.
        self.spot: dict[str, list[Slot]] = {}
        self._predictions: dict[str, list[Slot]] = {}
        self._refreshing = False
        # A change that came while a read was under way, so another read follows it.
        self._stale = False
        # The entities whose change may change the forecast: the price sensors, and Nord Pool's word that tomorrow is out.
        self._forecast_sources: set[str] = set()

    @property
    def site(self) -> Site:
        return self.ledger.site

    async def async_start(self) -> None:
        stored = await self._store.async_load()
        if stored:
            self.ledger.load(stored, (item.item_id for item in self.site.items))
        if prices_stored := await self._prices_store.async_load():
            self.prices.load(prices_stored)
            self._totals = total_slots(self.prices.slots())
        self.ledger.roll(dt_util.now())
        for source in self.site.sources():
            value = number(self.hass.states.get(source))
            if value is not None:
                self.ledger.read(source, value, dt_util.now(), self.sensor_price)
        self._changed()
        prices = {item.price_entity for item in self.site.items if item.price_entity}
        self._forecast_sources = prices | {available for entity_id in prices if (available := self._nordpool_available(entity_id))}
        self._forecast_sources |= self._prediction_entities()
        watched = self.site.sources() | self._forecast_sources
        if watched:
            self._unsubscribe.append(async_track_state_change_event(self.hass, sorted(watched), self._state_changed))
        # Every minute: periods start on the hour, and a schedule's price may change at any minute.
        self._unsubscribe.append(async_track_time_change(self.hass, self._tick, second=0))
        self._unsubscribe.append(async_at_started(self.hass, callback(lambda hass: self._refresh_spot())))

    async def async_stop(self) -> None:
        for unsubscribe in self._unsubscribe:
            unsubscribe()
        self._unsubscribe.clear()
        await self._store.async_save(self.ledger.dump())
        await self._prices_store.async_save(self.prices.dump())

    def renamed(self, old: str, new: str) -> None:
        """Keep a meter's last reading when its ID changes, as the next change is counted from it."""
        if old in self.ledger.readings:
            self.ledger.readings[new] = self.ledger.readings.pop(old)

    async def async_remove(self) -> None:
        await self._store.async_remove()
        await self._prices_store.async_remove()

    def _prediction_entities(self) -> set[str]:
        return {item.prediction_entity for item in self.site.items if item.prediction_entity}

    def sensor_price(self, item: Item) -> float | None:
        return number(self.hass.states.get(item.price_entity)) if item.price_entity else None

    def current_prices(self) -> dict[str, float | None]:
        return self.ledger.current_prices(dt_util.now(), self.sensor_price)

    def _scale(self) -> float:
        return 100 if self.entry.data.get(CONF_PRICE_UNIT) == "hundredths" else 1

    def shown_prices(self) -> dict[str, float | None]:
        """The current prices in the unit the site's prices are typed in."""
        return {key: None if price is None else price * self._scale() for key, price in self.current_prices().items()}

    def forecast(self) -> dict[str, dict[str, list[dict[str, Any]]]]:
        """The coming prices per element and in total, in the unit the site's prices are typed in."""
        now = dt_util.now()
        keys = [element.element_id for element in self.site.elements] + ["total"]
        return forecast(self._known(), keys, now.date())

    def _known(self) -> list[PricedSlot]:
        return known_prices(self.ledger, self.spot, self._scale(), dt_util.now().tzinfo)

    def cheapest(self, subentry_id: str) -> Cheapest:
        return cheapest(self.searches[subentry_id], self._totals, dt_util.now())

    def item_prices(self) -> dict[str, list[tuple[Slot, float]]]:
        """What the sensor-priced items cost per unit in each coming slot."""
        now = dt_util.now()
        return item_prices(self.ledger, self.spot, now, now.tzinfo)

    def predicted(self) -> list[PricedSlot]:
        """What is predicted from where the known prices end, or from the slot under way once they have ended."""
        end = self.prices.known_end()
        if end is None:
            return []
        now = dt_util.now()
        return predicted_prices(self.ledger, self._predictions, end, now, self._scale(), now.tzinfo)

    @callback
    def _keep_prices(self) -> None:
        now = dt_util.now()
        self.prices.add_known(self._known(), now)
        # Not while the known prices haven't been read, as the prediction's source may have rewritten the hours they cover.
        if self.spot:
            self.prices.add_predicted(self.predicted(), now)
        self.prices.prune(now)
        self._totals = total_slots(self.prices.slots())
        self._save(self._prices_store, self.prices.dump)

    @callback
    def _refresh_spot(self) -> None:
        """Read the price sensors' forecasts again, unless a read is already under way.

        Not before Home Assistant has started, as a price integration may not be set up yet, and its sensors change
        state while it is. The first read is made once it has started.
        """
        if self.hass.state is not CoreState.running or not any(item.price_entity for item in self.site.items):
            return
        if self._refreshing:
            self._stale = True
            return
        self._refreshing = True
        self.entry.async_create_background_task(self.hass, self._async_refresh_spot(), f"{DOMAIN} forecast")

    async def _async_refresh_spot(self) -> None:
        try:
            for entity_id in sorted({item.price_entity for item in self.site.items if item.price_entity}):
                slots = await self._async_spot(entity_id)
                if slots is not None:
                    self.spot[entity_id] = slots
                elif not self._is_nordpool(entity_id):
                    # A sensor whose attributes no longer carry a forecast has none. Nord Pool's last one stays.
                    self.spot.pop(entity_id, None)
            for entity_id in self._prediction_entities():
                state = self.hass.states.get(entity_id)
                # Kept while the sensor is unavailable, as what was predicted is still the latest.
                if state is not None and (slots := slots_of(state.attributes)) is not None:
                    self._predictions[entity_id] = slots
            self._keep_prices()
        finally:
            self._refreshing = False
        self._notify(self._clock_listeners)
        if self._stale:
            self._stale = False
            self._refresh_spot()

    def _is_nordpool(self, entity_id: str) -> bool:
        entry = er.async_get(self.hass).async_get(entity_id)
        return entry is not None and entry.platform == NORDPOOL

    async def _async_spot(self, entity_id: str) -> list[Slot] | None:
        state = self.hass.states.get(entity_id)
        if state is not None and (slots := slots_of(state.attributes)) is not None:
            return slots
        if self._is_nordpool(entity_id):
            return await self._async_nordpool(entity_id)
        return None

    def _nordpool_available(self, entity_id: str) -> str | None:
        """Nord Pool's Tomorrow price available sensor of the price sensor's area, when the price sensor is Nord Pool's."""
        registry = er.async_get(self.hass)
        registered = registry.async_get(entity_id)
        if registered is None or registered.platform != NORDPOOL:
            return None
        area = registered.unique_id.split("-", 1)[0]
        return registry.async_get_entity_id("binary_sensor", NORDPOOL, f"{area}-tomorrow_price_available")

    async def _async_nordpool(self, entity_id: str) -> list[Slot] | None:
        """Today's prices and, once out, tomorrow's, from Nord Pool's action. It answers from what the integration
        already holds and asks Nord Pool's API for any other day. Tomorrow is asked from the publishing hour on, as the
        integration itself looks for it only once an hour."""
        registered = er.async_get(self.hass).async_get(entity_id)
        if registered is None or registered.config_entry_id is None:
            return None
        area = registered.unique_id.split("-", 1)[0]
        today = dt_util.now(NORDPOOL_ZONE).date()
        days = [today]
        # East of Oslo, Nord Pool's day starts after the local midnight, so today's first hours are in its yesterday.
        if datetime.combine(today, time(), NORDPOOL_ZONE) > dt_util.start_of_local_day():
            days.insert(0, date.fromordinal(today.toordinal() - 1))
        available = self._nordpool_available(entity_id)
        out = available is not None and self.hass.states.is_state(available, STATE_ON)
        if out or dt_util.now(NORDPOOL_ZONE).hour >= NORDPOOL_PUBLISHES:
            days.append(date.fromordinal(today.toordinal() + 1))
        entries: list[tuple[datetime, datetime | None, float]] = []
        for day in days:
            try:
                response = await self.hass.services.async_call(
                    NORDPOOL,
                    "get_prices_for_date",
                    {"config_entry": registered.config_entry_id, "date": day.isoformat(), "areas": [area]},
                    blocking=True,
                    return_response=True,
                )
            except HomeAssistantError as error:
                if day > today and not out and entity_id not in self.spot:
                    # Not known to be out, and nothing older to keep.
                    break
                _LOGGER.warning("Nord Pool's prices for %s couldn't be read for the forecast: %s", day, error)
                return None
            for price in (response or {}).get(area, []):
                entries.append(
                    (datetime.fromisoformat(price["start"]), datetime.fromisoformat(price["end"]), price["price"] / NORDPOOL_PER_UNIT)
                )
        return slots_of_entries(entries)

    def meter_unit(self) -> str | None:
        """The meter's unit as it is now, or as it was when the site was saved."""
        state = self.hass.states.get(self.site.consumption_entity)
        return (state.attributes.get("unit_of_measurement") if state else None) or self.entry.data.get(CONF_UNIT)

    def price_unit(self) -> str:
        """The unit of a price per unit: the currency or its hundredths, per the meter's unit."""
        if self.entry.data.get(CONF_PRICE_UNIT) == "hundredths":
            money = self.entry.data.get(CONF_HUNDREDTH_SYMBOL) or DEFAULT_HUNDREDTH_SYMBOL
        else:
            money = self.hass.config.currency
        unit = self.meter_unit()
        return f"{money}/{unit}" if unit else money

    @callback
    def async_add_listener(self, listener: Callable[[], None], clock: bool = False) -> CALLBACK_TYPE:
        """Call the listener when the totals change, and every minute too when it depends on the clock."""
        listeners = self._clock_listeners if clock else self._listeners
        listeners.append(listener)
        return lambda: listeners.remove(listener)

    @callback
    def _state_changed(self, event: Event[EventStateChangedData]) -> None:
        entity_id = event.data["entity_id"]
        if entity_id in self._forecast_sources:
            # A forecast is in the attributes, so a change of them alone may bring a new one.
            self._refresh_spot()
        old, new = event.data["old_state"], event.data["new_state"]
        if old is not None and new is not None and old.state == new.state:
            return
        if entity_id in self.site.sources():
            value = number(new)
            if value is not None:
                # Saved even when nothing was priced, as the reading is where the next change is counted from.
                self.ledger.read(entity_id, value, dt_util.now(), self.sensor_price)
                self._changed()
                self._notify(self._listeners)
        else:
            # A price sensor's state is its price now.
            self._notify(self._clock_listeners)

    def _awaits_tomorrow(self) -> bool:
        """Whether Nord Pool may have published tomorrow's prices, which aren't here yet."""
        now = dt_util.now(NORDPOOL_ZONE)
        if now.hour < NORDPOOL_PUBLISHES:
            return False
        tomorrow = datetime.combine(date.fromordinal(now.toordinal() + 1), time(), NORDPOOL_ZONE)
        prices = {item.price_entity for item in self.site.items if item.price_entity}
        return any(
            self._is_nordpool(entity_id) and not any(slot.end > tomorrow for slot in self.spot.get(entity_id, [])) for entity_id in prices
        )

    @callback
    def _tick(self, moment: datetime) -> None:
        if moment.minute % NORDPOOL_EVERY == 0 and self._awaits_tomorrow():
            self._refresh_spot()
        if self.ledger.roll(dt_util.as_local(moment)):
            self._changed()
            self._notify(self._listeners)
        self._notify(self._clock_listeners)

    def _changed(self) -> None:
        """Save the ledger, and write the hours that have ended into the long-term statistics."""
        async_write(self.hass, self.entry, self.ledger.closed)
        self.ledger.closed.clear()
        self._save(self._store, self.ledger.dump)

    def _save(self, store: Store[dict[str, Any]], dump: Callable[[], dict[str, Any]]) -> None:
        def dumped() -> dict[str, Any]:
            self._saves_waiting.discard(store)
            return dump()

        # A call would put a save already waiting off again, and a meter may report more often than the delay is long.
        if store not in self._saves_waiting:
            self._saves_waiting.add(store)
            store.async_delay_save(dumped, SAVE_DELAY)

    def _notify(self, listeners: list[Callable[[], None]]) -> None:
        for listener in list(listeners):
            listener()
