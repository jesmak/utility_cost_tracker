"""The cheapest hours of a part of the day, chosen once for the whole of it by the site's total price.

The choice is made among all of the window's prices, the past ones too. Made among what is left, it would move on to the
next cheapest hours once the first ones had passed. Moments are compared in UTC, as two local times are compared by
their clocks alone, which go back in the autumn.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta

from .forecast import TOTAL, PricedSlot, Slot


@dataclass(frozen=True)
class Search:
    length: timedelta
    # The part of the day to look in, as a price's time window: an end before the start is on the next day, and the same
    # time for both is a whole day.
    start: time
    end: time
    in_a_row: bool


@dataclass(frozen=True)
class Cheapest:
    """Whether a moment is one of the cheapest hours, and when the run of them under way or the next one starts."""

    now: bool | None = None
    start: datetime | None = None


def total_slots(slots: list[PricedSlot]) -> list[Slot]:
    """The slots' total prices, in UTC."""
    return [Slot(slot.start.astimezone(UTC), slot.end.astimezone(UTC), slot.prices[TOTAL]) for slot in slots]


def _windows(search: Search, now: datetime) -> list[tuple[datetime, datetime]]:
    """The window under way or the next one, and the one after it."""
    windows = []
    for days in range(-1, 4):
        day = date.fromordinal(now.date().toordinal() + days)
        end_day = day if search.start < search.end else date.fromordinal(day.toordinal() + 1)
        start = datetime.combine(day, search.start, now.tzinfo).astimezone(UTC)
        end = datetime.combine(end_day, search.end, now.tzinfo).astimezone(UTC)
        # The clocks' change in the spring can move a short window's start past its end, and that day has no window.
        if start < end and end > now:
            windows.append((start, end))
    return windows[:2]


def _row(slots: list[Slot], length: timedelta) -> list[Slot]:
    """The cheapest slots in a row that last the length, the earliest of those alike. None when they don't fit."""
    best: list[Slot] = []
    best_mean = 0.0
    for first in range(len(slots)):
        last = next((index for index in range(first, len(slots)) if slots[index].end - slots[first].start >= length), None)
        if last is None:
            break
        row = slots[first : last + 1]
        mean = sum(slot.price * (slot.end - slot.start).total_seconds() for slot in row) / (row[-1].end - row[0].start).total_seconds()
        if not best or mean < best_mean - 1e-9:
            best, best_mean = row, mean
    return best


def _each(slots: list[Slot], length: timedelta) -> list[Slot]:
    """The cheapest slots that last the length together, in order, the earliest of those alike."""
    chosen: list[Slot] = []
    lasting = timedelta()
    for slot in sorted(slots, key=lambda slot: (slot.price, slot.start)):
        if lasting >= length:
            break
        chosen.append(slot)
        lasting += slot.end - slot.start
    return sorted(chosen, key=lambda slot: slot.start)


def _runs(search: Search, slots: list[Slot], window: tuple[datetime, datetime]) -> list[tuple[datetime, datetime]] | None:
    """The window's cheapest hours, the ones after each other as one run. None until the whole window has its prices."""
    start, end = window
    inside = [slot for slot in slots if slot.end > start and slot.start < end]
    if not inside or inside[0].start > start or inside[-1].end < end:
        return None
    if any(slot.end != following.start for slot, following in zip(inside, inside[1:], strict=False)):
        return None
    whole = [slot for slot in inside if slot.start >= start and slot.end <= end]
    if not whole:
        return []
    # Fewer hours may fit than were asked for: on the spring's short day, or when the window cuts the slots at its ends.
    length = min(search.length, whole[-1].end - whole[0].start)
    runs: list[tuple[datetime, datetime]] = []
    for slot in (_row if search.in_a_row else _each)(whole, length):
        if runs and runs[-1][1] == slot.start:
            runs[-1] = (runs[-1][0], slot.end)
        else:
            runs.append((slot.start, slot.end))
    return runs


def cheapest(search: Search, slots: list[Slot], now: datetime) -> Cheapest:
    """The cheapest hours at a local moment, from the total prices in UTC."""
    current, following = _windows(search, now)
    runs = _runs(search, slots, current)
    if runs is None:
        return Cheapest()
    left = [run for run in runs if run[1] > now] or _runs(search, slots, following) or []
    return Cheapest(any(start <= now < end for start, end in runs), left[0][0] if left else None)
