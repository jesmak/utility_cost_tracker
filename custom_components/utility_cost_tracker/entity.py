"""What every entity of a site shares: its device, its icon and its updates."""

from __future__ import annotations

from collections.abc import Iterable

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity import Entity

from .const import CONF_UTILITY, DOMAIN, ICONS
from .tracker import Tracker


@callback
def remove_left_behind(hass: HomeAssistant, entry: ConfigEntry, platform: str, entities: Iterable[Entity]) -> None:
    """Remove the platform's entities that a removed subentry or period has left behind.

    Every entity is on the site's one device, as Home Assistant ties a device to a single subentry. So none is tied to a
    subentry, and Home Assistant doesn't remove them with it.
    """
    registry = er.async_get(hass)
    current = {entity.unique_id for entity in entities}
    for registered in er.async_entries_for_config_entry(registry, entry.entry_id):
        if registered.domain == platform and registered.unique_id not in current:
            registry.async_remove(registered.entity_id)


class TrackerEntity(Entity):
    _attr_has_entity_name = True
    _attr_should_poll = False

    # Whether the state changes with the clock too.
    _clock = False

    def __init__(self, tracker: Tracker, key: str) -> None:
        entry = tracker.entry
        self._tracker = tracker
        self._attr_unique_id = f"{entry.entry_id}_{key}"
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, entry.entry_id)}, name=entry.title)
        self._attr_icon = ICONS.get(entry.data.get(CONF_UTILITY, "other"))

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(self._tracker.async_add_listener(self._updated, self._clock))

    @callback
    def _updated(self) -> None:
        self.async_write_ha_state()
