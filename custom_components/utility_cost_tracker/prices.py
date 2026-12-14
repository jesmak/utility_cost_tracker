"""A site's past prices and what was predicted of them, kept for the price card.

A prediction's source may rewrite its own past, so each prediction is kept as it was last seen before the price came
out. The past prices are kept as they were priced then.

Moments are told apart and compared in UTC, as two local times are compared by their clocks alone, which show the same
hour twice in the autumn.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

from .forecast import TOTAL, PricedSlot

KEPT = timedelta(days=7)


class PriceHistory:
    def __init__(self) -> None:
        # By the slots' starts in UTC.
        self.known: dict[datetime, PricedSlot] = {}
        # Each predicted slot's start, end and total, by its start in UTC.
        self.predicted: dict[datetime, tuple[datetime, datetime, float]] = {}

    def load(self, stored: dict[str, Any]) -> None:
        for start, end, prices in stored["known"]:
            slot = PricedSlot(datetime.fromisoformat(start), datetime.fromisoformat(end), prices)
            self.known[slot.start.astimezone(UTC)] = slot
        for start, end, total in stored["predicted"]:
            moment = datetime.fromisoformat(start)
            self.predicted[moment.astimezone(UTC)] = (moment, datetime.fromisoformat(end), total)

    def dump(self) -> dict[str, Any]:
        return {
            "known": [[slot.start.isoformat(), slot.end.isoformat(), slot.prices] for slot in self.slots()],
            "predicted": self.predictions(),
        }

    def slots(self) -> list[PricedSlot]:
        return [self.known[start] for start in sorted(self.known)]

    def predictions(self) -> list[list[Any]]:
        return [[start.isoformat(), end.isoformat(), total] for _, (start, end, total) in sorted(self.predicted.items())]

    def known_end(self) -> datetime | None:
        return max((slot.end.astimezone(UTC) for slot in self.known.values()), default=None)

    def add_known(self, slots: list[PricedSlot], now: datetime) -> None:
        """Take the prices in. A slot that has ended stays as it was priced, and the rest follow the site's settings."""
        now = now.astimezone(UTC)
        for slot in slots:
            start = slot.start.astimezone(UTC)
            if slot.end > now or start not in self.known:
                self.known[start] = slot

    def add_predicted(self, slots: list[PricedSlot], now: datetime) -> None:
        """Take predictions in, for slots whose price isn't out."""
        now = now.astimezone(UTC)
        end = self.known_end()
        for slot in slots:
            start = slot.start.astimezone(UTC)
            if start >= now and (end is None or start >= end):
                self.predicted[start] = (slot.start, slot.end, slot.prices[TOTAL])

    def prune(self, now: datetime) -> None:
        oldest = now.astimezone(UTC) - KEPT
        self.known = {start: slot for start, slot in self.known.items() if slot.end > oldest}
        self.predicted = {start: value for start, value in self.predicted.items() if value[1] > oldest}
