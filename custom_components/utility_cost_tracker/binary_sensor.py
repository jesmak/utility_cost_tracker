"""Whether now is one of the cheapest hours, for each cheapest hours subentry of a site."""

from __future__ import annotations

from homeassistant.components.binary_sensor import DOMAIN as PLATFORM
from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.config_entries import ConfigSubentry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import UtilityCostConfigEntry
from .entity import TrackerEntity, remove_left_behind
from .tracker import Tracker


async def async_setup_entry(hass: HomeAssistant, entry: UtilityCostConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback) -> None:
    tracker = entry.runtime_data
    entities = [CheapestNow(tracker, entry.subentries[subentry_id]) for subentry_id in tracker.searches]
    remove_left_behind(hass, entry, PLATFORM, entities)
    async_add_entities(entities)


class CheapestNow(TrackerEntity, BinarySensorEntity):
    _attr_translation_key = "cheapest_now"
    _clock = True

    def __init__(self, tracker: Tracker, subentry: ConfigSubentry) -> None:
        super().__init__(tracker, f"{subentry.subentry_id}_now")
        self._subentry_id = subentry.subentry_id
        self._attr_translation_placeholders = {"name": subentry.title}

    @property
    def is_on(self) -> bool | None:
        return self._tracker.cheapest(self._subentry_id).now
