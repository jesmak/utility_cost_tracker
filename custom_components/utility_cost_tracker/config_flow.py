"""Setting up a site, and its cost elements and items as subentries."""

from __future__ import annotations

from datetime import time
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentryData,
    ConfigSubentryFlow,
    SubentryFlowResult,
)
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    BooleanSelector,
    DateSelector,
    EntitySelector,
    EntitySelectorConfig,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TimeSelector,
)
from homeassistant.helpers.translation import async_get_translations
from homeassistant.util import dt as dt_util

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
    CONF_UTILITY,
    CONF_WEEKDAYS,
    CONF_WINDOW,
    DEFAULT_HUNDREDTH_SYMBOL,
    DEFAULT_PERIODS,
    DOMAIN,
    PRICE_UNITS,
    SUBENTRY_CHEAPEST,
    SUBENTRY_ELEMENT,
    SUBENTRY_ITEM,
    UTILITIES,
)
from .tariff import FEE_PERIODS, KIND_CONSTANT, KIND_FIXED_FEE, KIND_SENSOR, PERIODS, TIME_ALWAYS, TIME_OTHER, TIME_WINDOW

SENSOR = EntitySelector(EntitySelectorConfig(domain="sensor"))
DECIMAL = NumberSelector(NumberSelectorConfig(mode=NumberSelectorMode.BOX, step="any"))
HOURS = NumberSelector(NumberSelectorConfig(mode=NumberSelectorMode.BOX, min=0.25, max=24, step=0.25, unit_of_measurement="h"))
TAX = NumberSelector(NumberSelectorConfig(mode=NumberSelectorMode.BOX, min=0, max=100, step="any", unit_of_measurement="%"))


def choice(options: list[str] | tuple[str, ...], key: str, multiple: bool = False, dropdown: bool = True) -> SelectSelector:
    return SelectSelector(
        SelectSelectorConfig(
            options=list(options),
            translation_key=key,
            multiple=multiple,
            mode=SelectSelectorMode.DROPDOWN if dropdown and not multiple else SelectSelectorMode.LIST,
        )
    )


def site_schema(defaults: dict[str, Any], creating: bool) -> vol.Schema:
    fields: dict[Any, Any] = {}
    if creating:
        fields[vol.Required(CONF_NAME, default=defaults.get(CONF_NAME, ""))] = TextSelector()
    fields.update(
        {
            vol.Required(CONF_UTILITY, default=defaults.get(CONF_UTILITY, "electricity")): choice(list(UTILITIES), "utility"),
            vol.Required(CONF_CONSUMPTION_ENTITY, default=defaults.get(CONF_CONSUMPTION_ENTITY)): SENSOR,
            vol.Required(CONF_FACTOR, default=defaults.get(CONF_FACTOR, 1)): DECIMAL,
            vol.Required(CONF_PERIODS, default=defaults.get(CONF_PERIODS, DEFAULT_PERIODS)): choice(PERIODS, "period", True),
            vol.Required(CONF_PRICE_UNIT, default=defaults.get(CONF_PRICE_UNIT, "currency")): choice(PRICE_UNITS, "price_unit"),
            vol.Required(CONF_HUNDREDTH_SYMBOL, default=defaults.get(CONF_HUNDREDTH_SYMBOL, DEFAULT_HUNDREDTH_SYMBOL)): TextSelector(),
        }
    )
    return vol.Schema(fields)


class UtilityCostConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = self._validate(user_input)
            if not errors:
                name = user_input.pop(CONF_NAME)
                return self.async_create_entry(
                    title=name, data=self._with_unit(user_input), subentries=await self._elements(user_input[CONF_UTILITY])
                )
        return self.async_show_form(step_id="user", data_schema=site_schema(user_input or {}, True), errors=errors)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = self._validate(user_input)
            if not errors:
                # The update listener reloads the entry.
                return self.async_update_and_abort(entry, data=self._with_unit(user_input))
        return self.async_show_form(step_id="reconfigure", data_schema=site_schema(user_input or dict(entry.data), False), errors=errors)

    def _validate(self, user_input: dict[str, Any]) -> dict[str, str]:
        errors: dict[str, str] = {}
        if not user_input[CONF_PERIODS]:
            errors[CONF_PERIODS] = "no_periods"
        if user_input[CONF_FACTOR] <= 0:
            errors[CONF_FACTOR] = "not_positive"
        if user_input[CONF_PRICE_UNIT] == "hundredths" and not user_input[CONF_HUNDREDTH_SYMBOL].strip():
            errors[CONF_HUNDREDTH_SYMBOL] = "no_symbol"
        return errors

    def _with_unit(self, user_input: dict[str, Any]) -> dict[str, Any]:
        """The data with the meter's unit, for the price sensors while the meter has no state."""
        state = self.hass.states.get(user_input[CONF_CONSUMPTION_ENTITY])
        unit = state.attributes.get("unit_of_measurement") if state else None
        return {**user_input, CONF_UNIT: unit}

    async def _elements(self, utility: str) -> list[ConfigSubentryData]:
        """The cost elements a new site of the utility starts with, named in Home Assistant's language."""
        names = await async_get_translations(self.hass, self.hass.config.language, "selector", {DOMAIN})
        prefix = f"component.{DOMAIN}.selector.default_element.options."
        return [
            ConfigSubentryData(
                subentry_type=SUBENTRY_ELEMENT, title=names.get(prefix + key, key), data={CONF_TAX: 0, CONF_INCOME: income}, unique_id=None
            )
            for key, income in UTILITIES[utility]
        ]

    @classmethod
    @callback
    def async_get_supported_subentry_types(cls, config_entry: ConfigEntry) -> dict[str, type[ConfigSubentryFlow]]:
        return {SUBENTRY_ELEMENT: ElementSubentryFlow, SUBENTRY_ITEM: ItemSubentryFlow, SUBENTRY_CHEAPEST: CheapestSubentryFlow}


class ElementSubentryFlow(ConfigSubentryFlow):
    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        if user_input is not None:
            return self.async_create_entry(title=user_input[CONF_NAME], data=self._data(user_input))
        return self.async_show_form(step_id="user", data_schema=self._schema({}))

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        subentry = self._get_reconfigure_subentry()
        if user_input is not None:
            return self.async_update_and_abort(self._get_entry(), subentry, title=user_input[CONF_NAME], data=self._data(user_input))
        return self.async_show_form(step_id="reconfigure", data_schema=self._schema({CONF_NAME: subentry.title, **subentry.data}))

    def _schema(self, defaults: dict[str, Any]) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME, default=defaults.get(CONF_NAME, "")): TextSelector(),
                vol.Required(CONF_TAX, default=defaults.get(CONF_TAX, 0)): TAX,
                vol.Required(CONF_INCOME, default=defaults.get(CONF_INCOME, False)): BooleanSelector(),
            }
        )

    def _data(self, user_input: dict[str, Any]) -> dict[str, Any]:
        return {CONF_TAX: user_input[CONF_TAX], CONF_INCOME: user_input[CONF_INCOME]}


class ItemSubentryFlow(ConfigSubentryFlow):
    """An item: its kind first, then its own fields, then its prediction's and its time window when it has one."""

    def __init__(self) -> None:
        self._name = ""
        self._item: dict[str, Any] = {}

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        if not self._elements():
            return self.async_abort(reason="no_elements")
        return self.async_show_menu(step_id="user", menu_options=[KIND_CONSTANT, KIND_SENSOR, KIND_FIXED_FEE])

    async def async_step_constant(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return await self._kind_step(KIND_CONSTANT, KIND_CONSTANT, user_input, {})

    async def async_step_sensor(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return await self._kind_step(KIND_SENSOR, KIND_SENSOR, user_input, {})

    async def async_step_fixed_fee(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return await self._kind_step(KIND_FIXED_FEE, KIND_FIXED_FEE, user_input, {})

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        subentry = self._get_reconfigure_subentry()
        defaults = {CONF_NAME: subentry.title, **subentry.data}
        # A new price whose day has come is shown as the price, leaving its fields free for the next change.
        price_from = defaults.get(CONF_PRICE_FROM)
        if price_from and price_from <= dt_util.now().date().isoformat():
            defaults[CONF_PRICE] = defaults.pop(CONF_NEW_PRICE)
            del defaults[CONF_PRICE_FROM]
        return await self._kind_step("reconfigure", subentry.data[CONF_KIND], user_input, defaults)

    async def async_step_prediction(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        if user_input is not None:
            self._item.update(user_input)
            return await self._window_or_finish()
        defaults = self._get_reconfigure_subentry().data if self.source == "reconfigure" else {}
        schema = vol.Schema(
            {
                vol.Required(CONF_PREDICTION_MULTIPLIER, default=defaults.get(CONF_PREDICTION_MULTIPLIER, 1)): DECIMAL,
                vol.Required(CONF_PREDICTION_INCLUDES_TAX, default=defaults.get(CONF_PREDICTION_INCLUDES_TAX, False)): BooleanSelector(),
            }
        )
        return self.async_show_form(step_id="prediction", data_schema=schema)

    async def _window_or_finish(self) -> SubentryFlowResult:
        return await self.async_step_window() if self._item.get(CONF_TIMING) == TIME_WINDOW else self._finish()

    async def async_step_window(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        if user_input is not None:
            self._item[CONF_WINDOW] = {
                CONF_START: user_input[CONF_START],
                CONF_END: user_input[CONF_END],
                CONF_WEEKDAYS: [int(day) for day in user_input.get(CONF_WEEKDAYS, [])],
                CONF_MONTHS: [int(month) for month in user_input.get(CONF_MONTHS, [])],
            }
            return self._finish()
        defaults = self._item.get(CONF_WINDOW) or {}
        if not defaults and self.source == "reconfigure":
            defaults = self._get_reconfigure_subentry().data.get(CONF_WINDOW) or {}
        schema = vol.Schema(
            {
                vol.Required(CONF_START, default=defaults.get(CONF_START, "07:00:00")): TimeSelector(),
                vol.Required(CONF_END, default=defaults.get(CONF_END, "22:00:00")): TimeSelector(),
                vol.Optional(CONF_WEEKDAYS, default=[str(day) for day in defaults.get(CONF_WEEKDAYS, [])]): choice(
                    [str(day) for day in range(7)], "weekday", True
                ),
                vol.Optional(CONF_MONTHS, default=[str(month) for month in defaults.get(CONF_MONTHS, [])]): choice(
                    [str(month) for month in range(1, 13)], "month", True
                ),
            }
        )
        return self.async_show_form(step_id="window", data_schema=schema)

    async def _kind_step(self, step_id: str, kind: str, user_input: dict[str, Any] | None, defaults: dict[str, Any]) -> SubentryFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            if user_input.get(CONF_INCLUDES_TAX) and not user_input.get(CONF_TAXED):
                errors[CONF_INCLUDES_TAX] = "includes_untaxed"
            elif (user_input.get(CONF_NEW_PRICE) is None) != (not user_input.get(CONF_PRICE_FROM)):
                errors[CONF_NEW_PRICE if user_input.get(CONF_NEW_PRICE) is None else CONF_PRICE_FROM] = "dated_incomplete"
            else:
                values = dict(user_input)
                self._name = values.pop(CONF_NAME)
                self._item = {CONF_KIND: kind, **values}
                if values.get(CONF_PREDICTION_ENTITY):
                    return await self.async_step_prediction()
                return await self._window_or_finish()
        return self.async_show_form(step_id=step_id, data_schema=self._schema(kind, user_input or defaults), errors=errors)

    def _finish(self) -> SubentryFlowResult:
        data = dict(self._item)
        if data.get(CONF_TIMING) != TIME_WINDOW:
            data.pop(CONF_WINDOW, None)
        if self.source == "reconfigure":
            return self.async_update_and_abort(self._get_entry(), self._get_reconfigure_subentry(), title=self._name, data=data)
        return self.async_create_entry(title=self._name, data=data)

    def _elements(self) -> dict[str, str]:
        entry = self._get_entry()
        return {sub.subentry_id: sub.title for sub in entry.subentries.values() if sub.subentry_type == SUBENTRY_ELEMENT}

    def _schema(self, kind: str, defaults: dict[str, Any]) -> vol.Schema:
        elements = self._elements()
        element_selector = SelectSelector(SelectSelectorConfig(options=[{"value": key, "label": title} for key, title in elements.items()]))
        fields: dict[Any, Any] = {
            vol.Required(CONF_NAME, default=defaults.get(CONF_NAME, "")): TextSelector(),
            # An item whose element was removed defaults to the first one left.
            vol.Required(
                CONF_ELEMENT, default=element if (element := defaults.get(CONF_ELEMENT)) in elements else next(iter(elements), None)
            ): element_selector,
        }
        if kind == KIND_SENSOR:
            fields[vol.Required(CONF_PRICE_ENTITY, default=defaults.get(CONF_PRICE_ENTITY))] = SENSOR
            fields[vol.Required(CONF_MULTIPLIER, default=defaults.get(CONF_MULTIPLIER, 1))] = DECIMAL
            fields[vol.Required(CONF_ADDEND, default=defaults.get(CONF_ADDEND, 0))] = DECIMAL
        else:
            fields[vol.Required(CONF_PRICE, default=defaults.get(CONF_PRICE, 0))] = DECIMAL
            # Suggested values rather than defaults, so the fields can be emptied.
            fields[vol.Optional(CONF_NEW_PRICE, description={"suggested_value": defaults.get(CONF_NEW_PRICE)})] = DECIMAL
            fields[vol.Optional(CONF_PRICE_FROM, description={"suggested_value": defaults.get(CONF_PRICE_FROM)})] = DateSelector()
        if kind == KIND_FIXED_FEE:
            fields[vol.Required(CONF_FEE_PERIOD, default=defaults.get(CONF_FEE_PERIOD, "month"))] = choice(FEE_PERIODS, "fee_period")
        fields[vol.Required(CONF_TAXED, default=defaults.get(CONF_TAXED, True))] = BooleanSelector()
        fields[vol.Required(CONF_INCLUDES_TAX, default=defaults.get(CONF_INCLUDES_TAX, False))] = BooleanSelector()
        if kind == KIND_SENSOR:
            # A suggested value rather than a default, so the field can be emptied.
            prediction = defaults.get(CONF_PREDICTION_ENTITY)
            fields[vol.Optional(CONF_PREDICTION_ENTITY, description={"suggested_value": prediction})] = SENSOR
        if kind != KIND_FIXED_FEE:
            timings = [TIME_ALWAYS, TIME_WINDOW, TIME_OTHER]
            fields[vol.Required(CONF_TIMING, default=defaults.get(CONF_TIMING, TIME_ALWAYS))] = choice(timings, "timing", dropdown=False)
            # A suggested value rather than a default, so the field can be emptied to read the site's meter again.
            entity = defaults.get(CONF_CONSUMPTION_ENTITY)
            fields[vol.Optional(CONF_CONSUMPTION_ENTITY, description={"suggested_value": entity})] = SENSOR
            fields[vol.Required(CONF_FACTOR, default=defaults.get(CONF_FACTOR, 1))] = DECIMAL
        return vol.Schema(fields)


class CheapestSubentryFlow(ConfigSubentryFlow):
    """Cheapest hours to look for: how many, in which part of the day, and whether in a row."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        if not self._changing_price():
            return self.async_abort(reason="no_changing_price")
        return self._form("user", user_input, {})

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        subentry = self._get_reconfigure_subentry()
        return self._form("reconfigure", user_input, {CONF_NAME: subentry.title, **subentry.data})

    def _form(self, step_id: str, user_input: dict[str, Any] | None, defaults: dict[str, Any]) -> SubentryFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            if user_input[CONF_HOURS] * 60 > self._minutes(user_input):
                errors[CONF_HOURS] = "too_long"
            else:
                data = dict(user_input)
                name = data.pop(CONF_NAME)
                if self.source == "reconfigure":
                    return self.async_update_and_abort(self._get_entry(), self._get_reconfigure_subentry(), title=name, data=data)
                return self.async_create_entry(title=name, data=data)
        return self.async_show_form(step_id=step_id, data_schema=self._schema(user_input or defaults), errors=errors)

    def _minutes(self, user_input: dict[str, Any]) -> int:
        """How long the part of the day is, the same time for both being a whole day."""
        start, end = (time.fromisoformat(user_input[key]) for key in (CONF_START, CONF_END))
        return (end.hour * 60 + end.minute - start.hour * 60 - start.minute) % (24 * 60) or 24 * 60

    def _changing_price(self) -> bool:
        """Whether the site's total price has a part from a sensor. Income and separate meters aren't in it."""
        subentries = self._get_entry().subentries.values()
        costs = {sub.subentry_id for sub in subentries if sub.subentry_type == SUBENTRY_ELEMENT and not sub.data.get(CONF_INCOME)}
        return any(
            sub.data[CONF_KIND] == KIND_SENSOR and sub.data[CONF_ELEMENT] in costs and not sub.data.get(CONF_CONSUMPTION_ENTITY)
            for sub in subentries
            if sub.subentry_type == SUBENTRY_ITEM
        )

    def _schema(self, defaults: dict[str, Any]) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME, default=defaults.get(CONF_NAME, "")): TextSelector(),
                vol.Required(CONF_HOURS, default=defaults.get(CONF_HOURS, 2)): HOURS,
                vol.Required(CONF_IN_A_ROW, default=defaults.get(CONF_IN_A_ROW, True)): BooleanSelector(),
                vol.Required(CONF_START, default=defaults.get(CONF_START, "00:00:00")): TimeSelector(),
                vol.Required(CONF_END, default=defaults.get(CONF_END, "00:00:00")): TimeSelector(),
            }
        )
