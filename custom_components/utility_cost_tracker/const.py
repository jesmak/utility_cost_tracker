"""Constants for Utility cost tracker."""

DOMAIN = "utility_cost_tracker"

SUBENTRY_ELEMENT = "element"
SUBENTRY_ITEM = "item"
SUBENTRY_CHEAPEST = "cheapest_hours"

CONF_UTILITY = "utility"
CONF_CONSUMPTION_ENTITY = "consumption_entity"
CONF_UNIT = "unit"
CONF_FACTOR = "factor"
CONF_PERIODS = "periods"
CONF_PRICE_UNIT = "price_unit"
CONF_HUNDREDTH_SYMBOL = "hundredth_symbol"
CONF_TAX = "tax"
CONF_INCOME = "income"
CONF_ELEMENT = "element"
CONF_KIND = "kind"
CONF_PRICE = "price"
CONF_NEW_PRICE = "new_price"
CONF_PRICE_FROM = "price_from"
CONF_PRICE_ENTITY = "price_entity"
CONF_MULTIPLIER = "multiplier"
CONF_ADDEND = "addend"
CONF_PREDICTION_ENTITY = "prediction_entity"
CONF_PREDICTION_MULTIPLIER = "prediction_multiplier"
CONF_PREDICTION_INCLUDES_TAX = "prediction_includes_tax"
CONF_TAXED = "taxed"
CONF_INCLUDES_TAX = "includes_tax"
CONF_TIMING = "timing"
CONF_WINDOW = "window"
CONF_FEE_PERIOD = "fee_period"
CONF_START = "start"
CONF_END = "end"
CONF_WEEKDAYS = "weekdays"
CONF_MONTHS = "months"
CONF_HOURS = "hours"
CONF_IN_A_ROW = "in_a_row"

DEFAULT_PERIODS = ["day", "month", "year"]

PRICE_UNITS = ("currency", "hundredths")
# Home Assistant knows a currency's code but has no name or symbol for its hundredths, so the user gives one.
DEFAULT_HUNDREDTH_SYMBOL = "c"

# The elements a new site starts with, by its utility, and whether each is income. Their names come from the
# translations.
UTILITIES = {
    "electricity": (("energy", False), ("transfer", False)),
    "electricity_production": (("sold_energy", True), ("production_transfer", False)),
    "water": (("water", False), ("wastewater", False)),
    "gas": (("gas", False), ("transfer", False)),
    "district_heating": (("energy", False), ("basic_fee", False)),
    "other": (("costs", False),),
}
ICONS = {
    "electricity": "mdi:lightning-bolt",
    "electricity_production": "mdi:solar-power",
    "water": "mdi:water",
    "gas": "mdi:fire",
    "district_heating": "mdi:radiator",
    "other": "mdi:cash",
}

STORAGE_VERSION = 1
