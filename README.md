# Utility cost tracker

Home Assistant integration that follows what electricity, water or gas costs by the hour, day, week, month and year,
each item of the bill on its own and in totals.

[![GitHub Release][releases-shield]][releases] [![GitHub Release Date][release-date-shield]][releases] [![Downloads][downloads-shield]][releases] [![Marketplace][marketplace-shield]][marketplace] [![License][license-shield]](LICENSE)

<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/dashboard-light.png#gh-light-mode-only" width="1000" alt="A dashboard with a home's electricity bill for January so far, its estimate for the whole month, a chart of the days and the bill's items under Energy and Transfer, beside it today's cost by the hour, the week's total with a bar of each element's share, the price now, and the home's water bill with Water and Wastewater">
<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/dashboard-dark.png#gh-dark-mode-only" width="1000" alt="A dashboard with a home's electricity bill for January so far, its estimate for the whole month, a chart of the days and the bill's items under Energy and Transfer, beside it today's cost by the hour, the week's total with a bar of each element's share, the price now, and the home's water bill with Water and Wastewater">

The data in the picture is made up.

## What is it?

A utility bill is rarely one price times the consumption. An electricity bill can have a spot price, the seller's
margin, a transfer price that is different at night, an electricity tax, monthly fees, and value added tax on all of
it. A water bill has water and wastewater per cubic metre and a basic fee.

Utility cost tracker takes the meter you already have in Home Assistant and the prices of your bill, and keeps a
running total of each item of the bill and of the whole, with sensors you can show on a dashboard and keep in the
long-term statistics. It doesn't fetch prices from anywhere. A price that varies comes from any sensor you already
have, such as a spot price from Nord Pool. When the sensor knows the coming prices, the integration can also pick the
cheapest hours of the day for you.

Each place you follow is a **site**, such as the electricity of a home or the water of a cabin. A site's bill is made
of **cost elements**, the parts of the bill that share a tax rate, such as Energy and Transfer. Each element holds
**items**, the lines of the bill.

- **A constant price per unit:** a margin, an electricity tax, a transfer price, a fixed-price contract, water per m³.
- **A price per unit from a sensor:** a spot price, with a multiplier and an addition.
- **A fixed fee** per day, month or year, such as a basic fee or a standing charge. A negative fee is a credit.

An element can also be **income**, such as produced energy sold to the grid, read from a meter of its own. Its sensors
show the income as a positive amount, and the site's total subtracts it. A site whose meter is the energy fed into the
grid is set up with the utility electricity production, and its total is then what the production brought in after
its costs. How a contract credits a surplus, or carries one over to the next bill, is left to the bill. The
integration counts what each period itself brought in and cost.

Prices are entered as the bill or the contract states them, with or without tax. A price per unit can apply always,
in a time window (hours, weekdays and months), or at other times, whenever none of the element's windowed items
applies. Day and night transfer, or a winter weekday tariff and the price at other times, are then items of their
own, each with its own sensors, and the element adds them up.

The integration counts the costs itself and keeps its totals in Home Assistant's storage, so a restart or a reload
neither loses nor repeats anything. Consumption that came while Home Assistant was down is counted when it is back,
at the prices in force then.

## Installation

### With the Marketplace

1. Open Settings › Marketplace, choose Add from link and paste `https://github.com/jesmak/utility_cost_tracker`
2. Open Utility cost tracker in the Marketplace and choose Install
3. Restart Home Assistant
4. In Settings, open Devices & services, add an integration and choose Utility cost tracker

### Manual

1. Copy `custom_components/utility_cost_tracker` from the source code of the [latest release][releases] to the
   `config/custom_components` folder of your Home Assistant installation
2. Restart Home Assistant
3. In Settings, open Devices & services, add an integration and choose Utility cost tracker

## Settings

Every setting can be changed later. A change applies from then on, and the totals so far are kept.

### Site

Added as an integration entry. Its settings are changed with Reconfigure.

| Name                  | Type                                                                              | Description                                                                                                                                                      | Default          |
| --------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Name                  | text                                                                              | The name of the site and its device, such as Home electricity.                                                                                                   | required         |
| Utility               | electricity, electricity production, water, gas, district heating, something else | The cost elements a new site starts with (below), and the icon of its sensors.                                                                                   | electricity      |
| Meter                 | sensor                                                                            | A sensor with the meter's cumulative reading, such as the total energy imported in kWh, the energy exported for electricity production, or the water used in m³. | required         |
| Conversion factor     | number                                                                            | The reading is multiplied by this before any price, such as from gas m³ to kWh.                                                                                  | 1                |
| Periods               | hour, day, week, month, year                                                      | Each item and total gets a sensor for each period chosen. A week starts on Monday.                                                                               | day, month, year |
| Price unit            | currency, hundredths of the currency                                              | Whether prices are typed in the currency or in its hundredths, such as cents or öre per kWh. The price sensors show prices in the same unit.                     | currency         |
| Symbol for hundredths | text                                                                              | The symbol the price sensors use for a hundredth, such as c, öre or p. Only used when prices are in hundredths.                                                  | c                |

A new site starts with the cost elements of its utility, named in Home Assistant's language and with no tax. They are Energy
and Transfer for electricity, Sold energy as income and Production transfer for electricity production, Water and
Wastewater for water, Gas and Transfer for gas, Energy and Basic fee for district heating, and Costs for something
else. They can be renamed, given a tax rate or removed like any other.

### Cost element

Added to a site with Add cost element.

| Name     | Type   | Description                                                                                     | Default  |
| -------- | ------ | ----------------------------------------------------------------------------------------------- | -------- |
| Name     | text   | Such as Energy, Transfer, Water or Wastewater.                                                  | required |
| Tax rate | number | The element's tax rate in per cent, such as value added tax. Each item says whether it's taxed. | 0        |
| Income   | switch | What the site is paid, such as energy sold to the grid. The site's total subtracts it.          | off      |

### Item

Added to a site with Add item, which first asks for its kind. Prices per unit are in the site's price unit, and fixed
fees always in the currency.

| Name                    | Kinds            | Description                                                                                                                                                                           | Default  |
| ----------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Name                    | all              | Such as Spot price, Margin, Day transfer or Monthly fee.                                                                                                                              | required |
| Cost element            | all              | The element the item belongs to.                                                                                                                                                      | required |
| Price per unit          | constant         | The price per unit of consumption.                                                                                                                                                    | 0        |
| Price sensor            | sensor           | The sensor with the price.                                                                                                                                                            | required |
| Multiplier              | sensor           | Turns the sensor's value into the site's price unit, such as 100 from the currency to its hundredths.                                                                                 | 1        |
| Addition                | sensor           | Added to the price after the multiplier.                                                                                                                                              | 0        |
| Price prediction sensor | sensor           | A sensor that lists predicted prices further ahead than the known ones, in one of the shapes of [the price forecast](#the-price-forecast). For the [price card](#utility-price-card). |          |
| Amount                  | fixed fee        | The fee per period, in the currency. A negative amount is a credit.                                                                                                                   | 0        |
| Charged every           | fixed fee        | Day, month or year.                                                                                                                                                                   | month    |
| New price per unit      | constant         | A price entered ahead of time, such as next year's transfer price. Given together with its date.                                                                                      |          |
| New price from          | constant         | The day the new price takes over. See [price changes](#price-changes).                                                                                                                |          |
| New amount              | fixed fee        | An amount entered ahead of time, such as next year's basic fee. Given together with its date.                                                                                         |          |
| New amount from         | fixed fee        | The day the new amount takes over. See [price changes](#price-changes).                                                                                                               |          |
| Taxed                   | all              | The element's tax rate is added to the item.                                                                                                                                          | on       |
| Price includes tax      | all              | The price is typed with tax, the way a contract or bill shows it. Only for a taxed item.                                                                                              | off      |
| When it applies         | constant, sensor | Always, at set times, or at other times, whenever none of the element's items at set times applies.                                                                                   | always   |
| Separate meter          | constant, sensor | A sub-meter to read instead of the site's meter, such as a car charger's. The site's conversion factor doesn't apply to it.                                                           |          |
| Conversion factor       | constant, sensor | The consumption is multiplied by this before the price, such as 0.9 for wastewater billed on 90 % of the water.                                                                       | 1        |

An item with a price prediction sensor then asks how it gives its prices. On a site with several price sensors, each
needs a prediction sensor, or the prediction is left out.

| Name                    | Description                                                                          | Default |
| ----------------------- | ------------------------------------------------------------------------------------ | ------- |
| Prediction multiplier   | Turns the predicted price into the site's price unit, as the price sensor's own does | 1       |
| Prediction includes tax | The predicted price has the tax in it, whether or not the price sensor's has         | off     |

An item at set times then asks for the times.

| Name     | Type     | Description                                                                                                | Default |
| -------- | -------- | ---------------------------------------------------------------------------------------------------------- | ------- |
| From     | time     | The window's start.                                                                                        | 07:00   |
| Until    | time     | The window's end. A time earlier than the start runs past midnight. The same time as the start is all day. | 22:00   |
| Weekdays | weekdays | The days the window applies on. None chosen for every day.                                                 |         |
| Months   | months   | The months the window applies in. None chosen for every month.                                             |         |

Windows of the same element shouldn't overlap, as consumption in an overlap is counted by both items.

A price from a sensor that is unavailable is taken as its last known value. Until a sensor has had a value once, its
item counts nothing.

### Cheapest hours

Added to a site with Add cheapest hours, as many times as there are things to run in them, such as two hours for a
dishwasher and five for a water heater. The site needs an item with a price from a sensor that knows
[the coming prices](#the-price-forecast). What the hours give is in [the cheapest hours](#the-cheapest-hours).

| Name           | Type   | Description                                                                                                                                                 | Default  |
| -------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Name           | text   | Such as Dishwasher.                                                                                                                                         | required |
| How many hours | number | In steps of a quarter of an hour.                                                                                                                           | 2        |
| In a row       | switch | One uninterrupted run. When off, the cheapest times are chosen one by one, for something that can stop and go on later.                                     | on       |
| From           | time   | The start of the part of the day the hours are looked for in.                                                                                               | 00:00    |
| Until          | time   | The end of that part of the day. A time earlier than the start runs past midnight. The same time as the start is all day, from that time to the next day's. | 00:00    |

## Sensors

All sensors of a site are on its device. The cost sensors are in the currency set in Home Assistant (Settings ›
System › General), whatever it is, with the state class `total` and a `last_reset` at the start of their period, so
the long-term statistics keep every period's cost. Each exists once for each period the site follows, named by it
(Total today, Total this month). The price sensors are in the site's price unit per the meter's unit, such as EUR/kWh,
or c/kWh when prices are typed in hundredths.

| Sensor                           | What it shows                                                          | Enabled |
| -------------------------------- | ---------------------------------------------------------------------- | ------- |
| _Item_ today                     | The item's cost before tax                                             | no      |
| _Element_ usage before tax today | The element's items priced per unit, before tax and without fixed fees | no      |
| _Element_ usage with tax today   | The same with the tax                                                  | no      |
| _Element_ tax today              | The element's tax, fixed fees included                                 | no      |
| _Element_ total today            | All of the element's items, fixed fees included, with tax              | yes     |
| Tax today                        | The site's taxes                                                       | no      |
| Total today                      | The site's total                                                       | yes     |
| _Element_ price now              | The element's price per unit of the site's meter now, with tax         | no      |
| Price now                        | The site's price per unit now, with tax                                | no      |

A site starts with only the totals enabled, its own and each element's, so it doesn't begin with a sensor for
everything. The rest are enabled on the device's page, as many as you need. Their costs are counted all the same, so a
sensor enabled later shows its period so far, and its long-term statistics start from then.

A fixed fee is added in full at the start of its period, whatever the consumption. It shows only in the sensors of
its own period and longer ones, so a monthly fee is in the month's and the year's totals but not in the week's, the
day's or the hour's. The fee's own sensors exist only for those periods too, so a monthly fee has a sensor for the
month and the year. A fee added in the middle of its period is added at once, as it is due for that period.

A yearly fee is likewise only in the year's sensors. A fee that a contract states per year but bills every month, as
district heating's basic fee often is, is entered as a monthly fee of a twelfth of it, so the months show it too.

The price sensors leave out items with a separate meter, as those aren't priced per unit of the site's meter.

An income element's sensors and its items' show the income as a positive amount. Every element's and item's sensor,
cost or income, has an attribute `negative_value` with the same amount negative, for wherever it is wanted that way
round without a template. The site's Total and Tax subtract the income and its
tax. An income element's price now is what it pays per unit of the meter its items read, even a separate one, and is
left out of the site's Price now, which stays what the site's own meter costs.

### Price changes

A constant price or a fixed fee can be given a new price and the day it starts, ahead of time, so a change on
1 January needs nobody at the keyboard at midnight. A price per unit changes at the start of that day in Home
Assistant's time zone, in what is counted and in the current price sensors, and on a site with a sensor-priced item
also in the price forecast. A fixed fee takes the new amount from the first period that starts on that day or later, so
a monthly fee whose new amount starts on the 15th is charged at it from the next month on.

Once the day has passed, editing the item shows the new price as its price and leaves the new price's fields empty for
the next change. Until then the item keeps both as they were entered.

### How consumption is priced

Each time the meter reports a new reading, the consumption since its previous reading is priced at the prices in force
at that moment. The integration knows nothing of price periods, so a spot price that changes every hour, every 15
minutes or at any other pace works the same way.

How exactly the costs follow a changing price depends on how often the meter reports. A meter that reports every few
seconds puts practically all consumption on the right price. One that reports once an hour has each hour's consumption
priced at the price in force when its reading arrives, which a spot price changing every 15 minutes makes coarse.

Consumption from while Home Assistant was down is priced as one reading when it is back, at the prices in force then.

### The price forecast

When a site's spot price sensor knows the coming prices, the price sensors show them too, with every item of the
bill added, such as the day and night transfer, the taxes and the margin. A charging planner, a heat pump automation or a chart
can then steer by what a unit really costs, not by the spot price alone. The forecast is in two attributes,
`prices_today` and `prices_tomorrow`, on Price now and on each element's price now. Enable those sensors to get it.

```yaml
prices_today:
  - time: "2026-12-02T23:00:00+02:00"
    price: 15.6815
  - time: "2026-12-02T23:15:00+02:00"
    price: 15.1027
prices_tomorrow: []
```

Each entry is a slot's start and its price per unit with tax, in the site's price unit. `prices_today` is the whole
day as far as the spot price's source gives it, the hours already past too. `prices_tomorrow` fills when the next
day's prices are out. East of Central Europe it has its first hours before that, as Nord Pool's day starts there after
midnight. This is the same shape as
[EV Smart Charging](https://github.com/jonasbkarlsson/ev_smart_charging) reads, so it and anything else that reads
it can use Price now as its price sensor.

The coming spot prices are read from the price sensor of the site's spot price item, and nothing needs setting up:

- **A sensor that carries them in its attributes:** a pair of lists `prices_today` and `prices_tomorrow`, `raw_today`
  and `raw_tomorrow`, or `today_interval_prices` and `tomorrow_interval_prices`, or one list `prices`, `data` or
  `forecast`, each entry with its start (`time`, `start`, `hour`, `start_time` or `datetime`, with its offset) and its
  price (`price`, `value`, `price_ct_per_kwh` or `electricity_price`). These are the names EV Smart Charging
  recognises.
- **Home Assistant's own Nord Pool integration.** Its sensors carry no prices to come, so they are asked from its
  `nordpool.get_prices_for_date` action, today's and tomorrow's. Today's it already holds and answers without a request
  to Nord Pool. Tomorrow's are looked for every 15 minutes from 13 in Oslo's time until they are out, as the integration
  itself looks for them only once an hour.
- **Anything else** through a template sensor that writes the prices in the shape above.

Each slot is priced as it stands at its start, by the time windows in force then, so a window that starts inside a
slot shows from the next one. The forecast uses the prices set in the site as they are now, and a price changed later
applies from the moment it is changed. It ends where the spot price's own forecast does, and a site priced by
constants alone has none. The attributes are left out of the database, as they are long.

### The cheapest hours

Each [cheapest hours](#cheapest-hours) of a site has two entities, both enabled from the start.

| Entity                              | What it shows                                                                       |
| ----------------------------------- | ----------------------------------------------------------------------------------- |
| _Name_, cheapest hours now (binary) | On while the cheapest hours are under way                                           |
| _Name_, cheapest hours start        | When the run under way started or, when none is, the time the next known one starts |

The hours are chosen by the site's whole price per unit, the transfer and the taxes included, among the known prices.
Predicted prices aren't used. The choice is in the steps the prices come in, so with Nord Pool's prices the hours can
start at any quarter of an hour, and with hourly prices on the hour. A length between two steps is rounded up. Hours
that aren't in a row can be many short runs, which not every device is made for.

The hours are chosen once for each day, or for the part of the day that was set, among all of its prices. Once they
have passed, the sensor stays off until the next day's, however cheap the hours left are. The price card's cheapest
time looks only at what is ahead, so the two can differ.

Both entities are unknown until the prices of the whole time are known, which between two times means the next one.
With the hours looked for between 22:00 and 07:00, that is when the next day's prices are out. If they never come,
nothing is chosen, so something that must run every day needs a time of its own to fall back on.

## Statistics

Besides the sensors, the integration writes long-term statistics of its own for every item, whether or not the item's
sensors are enabled. They are found by the site's name wherever Home Assistant offers statistics, such as the
statistics graph card and Developer tools › Statistics.

| Statistic          | What it holds                       |
| ------------------ | ----------------------------------- |
| _Site_ _Item_      | The item's cost before tax          |
| _Site_ _Item_ tax  | The tax on the item                 |
| _Site_ consumption | The consumption of the site's meter |

Each is a running sum since the site was added, written once an hour for the hour that ended, so Home Assistant can
show its change over any hour, day, week, month or year. They need the recorder, which Home Assistant has on by
default. An item that is removed keeps its statistics, so earlier periods stay whole. Removing the site removes
them all.

## Utility cost card

The integration comes with a dashboard card for one site. It shows what a period has cost, the bill in its elements
and items, a chart of the period in parts, each part's share of the total, and an estimate for the whole period. The
period is changed in the card, and earlier periods are a tap away. Every part can be switched off, and the card has three
layouts.

- **Full** has everything.
- **Compact** has the total in its head, with the share bar and the chart under it, for one period.
- **Line** is one row with the total, the consumption and the estimate. Pressing it opens the full card in a dialog.

It works with whatever a site is set up for, with any utility, unit and currency, any elements and items, and with or
without fixed fees. The periods it offers are the ones the site follows, with the hour only where the site's known prices
change within an hour.

The integration serves the card itself and adds it to the dashboards' resources when it starts, so the card is always
the integration's own version. With the resources set in YAML (`resource_mode: yaml`), it can't add or update
itself, and the log says which line to add, change or remove.

The current period comes straight from the integration, so it needs none of the site's sensors enabled. Earlier
periods, the chart and the estimate come from the integration's [statistics](#statistics), so they reach back to when
the site was added and need the recorder.

### Card options

The card has a visual editor. Add **Utility cost** from the card picker and choose the site. The options can also be
written by hand, and `rows` and `height` only by hand. In a sections view the layout tab sets the card's height. They are
for where there is no layout tab, such as a masonry or panel view, or a stack or other card the card is inside, even in a
sections view. A row is a row of a sections view.

| Name                   | Type    | Description                                                                                                                                                                                                                                                                                       | Default                                                             |
| ---------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `type`                 | string  | `custom:utility-cost-card`                                                                                                                                                                                                                                                                        | required                                                            |
| `site`                 | string  | The site, as the id of its entry. The editor lists the sites by name                                                                                                                                                                                                                              | required                                                            |
| `layout`               | string  | `full`, `compact` or `line`                                                                                                                                                                                                                                                                       | `full`                                                              |
| `title`                | string  | A title in place of the site's name. A space hides it                                                                                                                                                                                                                                             | the site's name                                                     |
| `icon`                 | string  | An icon in place of the utility's own                                                                                                                                                                                                                                                             | the utility's icon                                                  |
| `period`               | string  | The period shown first, `hour`, `day`, `week`, `month` or `year`, when the site follows it                                                                                                                                                                                                        | `month`, or the site's longest period when it doesn't follow months |
| `show_price`           | boolean | The current price per unit, with tax                                                                                                                                                                                                                                                              | `true`                                                              |
| `show_periods`         | boolean | The switch between the periods the site follows                                                                                                                                                                                                                                                   | `true`                                                              |
| `show_earlier`         | boolean | The arrows to earlier periods                                                                                                                                                                                                                                                                     | `true`                                                              |
| `show_consumption`     | boolean | The period's consumption and the average price paid per unit, fixed fees left out                                                                                                                                                                                                                 | `true`                                                              |
| `show_estimate`        | boolean | [The estimate](#the-estimate) for the whole period, and the previous period to compare with                                                                                                                                                                                                       | `true`                                                              |
| `show_chart`           | boolean | [The chart](#the-chart) of the period in parts                                                                                                                                                                                                                                                    | `true`                                                              |
| `show_usage`           | boolean | The consumption as a line over the chart's bars                                                                                                                                                                                                                                                   | `true`                                                              |
| `show_partial`         | boolean | In the chart, the bars of periods the site was added in the middle of, such as [its first day](#the-chart)                                                                                                                                                                                        | `true`                                                              |
| `chart_rows`           | number  | The chart's height with its axis, in rows, from 1 to 4                                                                                                                                                                                                                                            | `3`, in the compact layout `2`                                      |
| `show_share`           | boolean | A bar of each element's share of the total, with the amounts under the pointer                                                                                                                                                                                                                    | `true`                                                              |
| `show_bill`            | boolean | The bill, with the elements, their items, the tax and the total. Without it, a legend tells the colours of the chart and the share bar, unless `show_legend` is off                                                                                                                               | `true`                                                              |
| `show_legend`          | boolean | The legend shown when the bill is off                                                                                                                                                                                                                                                             | `true`                                                              |
| `consumption_soft_max` | number  | The least the consumption line's scale reaches, per hour in the line's unit, such as kW for energy in kWh. Higher use grows the scale as usual, so a site that uses very little doesn't fill the chart with small changes                                                                         |                                                                     |
| `cost_soft_max`        | number  | The least the cost scale reaches, per hour in the currency. A day's chart has a bar per hour, a week's and a month's a bar per day and a year's a bar per month. A bar an hour long gets this as it is, a day long 24 times this and a month long 730 times. Higher costs grow the scale as usual |                                                                     |
| `tax`                  | string  | How tax is shown. `included` has it in every amount, `separate` shows amounts before tax and the tax on a row of its own, `none` leaves it out, the total included                                                                                                                                | `included`                                                          |
| `positive`             | string  | On a site with [income](#income), which side counts up, `costs` or `income`. The other side is subtracted from the total and drawn under zero in the chart. The editor offers it only on a site with income                                                                                       | `income` on an electricity production site, otherwise `costs`       |
| `lines`                | string  | Which items the bill lists under their elements, `all`, only the `picked` ones, or `none`                                                                                                                                                                                                         | `all`                                                               |
| `hidden_elements`      | list    | Elements left out of the card, by their ids. A hidden element is out of the total, the chart and the estimate too. The editor lists them by name                                                                                                                                                  |                                                                     |
| `picked_items`         | list    | Items given a [colour](#colours) of their own in the bill, the chart and the share bar, by their ids. The editor lists them by name                                                                                                                                                               |                                                                     |
| `colors`               | map     | A [colour](#colours) for an element, by the elements' ids. The editor lists them by name                                                                                                                                                                                                          |                                                                     |
| `list_rows`            | number  | The greatest height of the bill, in rows, while the card follows its content. A longer one scrolls                                                                                                                                                                                                | `4`                                                                 |
| `tap_action`           | action  | What a press on [a figure](#tap-hold-and-double-tap) does                                                                                                                                                                                                                                         | `more-info`                                                         |
| `hold_action`          | action  | What holding a figure does                                                                                                                                                                                                                                                                        | `none`                                                              |
| `double_tap_action`    | action  | What a double press on a figure does                                                                                                                                                                                                                                                              | `none`                                                              |
| `rows`                 | number  | The card's height in rows, where there is no layout tab                                                                                                                                                                                                                                           |                                                                     |
| `height`               | number  | The card's height in pixels, where whole rows don't fit the view. `rows` wins over it                                                                                                                                                                                                             |                                                                     |

The compact layout has no switch between periods, no arrows, no price now and no bill, and the line no chart or share bar
either. An option the layout has no place for is kept and does nothing.

Without the period switch the card stays on the period it is set to show.

### Tap, hold and double tap

The price now, the total and the consumption are each a button of their own, which opens the figure's own sensor unless
told otherwise. The sensors are the site's price sensor, its total sensor for the period shown and the meter. A figure
whose sensor is disabled isn't a button. `tap_action`, `hold_action` and `double_tap_action` change what a press does, and
take any of [Home Assistant's actions](https://www.home-assistant.io/dashboards/actions/).

### Income

On a site with income, the total is the side that counts up less the other, and a line under it tells both, such as
costs €79.10 · income €11.88. The bill lists the other side's elements last, with a minus. The share bar shows the
shares of the side that counts up, with the other side as a thin bar under it on the same scale, so it shows how much
of the one the other covers. Compared with the previous period, a lower total is shown as better when costs count up,
and a higher one when income does.

The average price leaves income out, so it stays what the site's meter cost. On an electricity production site, whose
meter is the energy sold, the consumption is what was sold, the average is what it was paid on average, and the price
in the head is the selling price now.

### The estimate

For the period under way, the card estimates what the whole period will cost. It is what the period has cost so far
and an estimate of the rest, which each period counts in the way that suits it.

- **A day and a year** take the rest as it went in the previous one from the same point to its end. At noon on
  12 November, a year's estimate is this year so far and last year from noon on 12 November to the end of December. A
  day's is today so far and yesterday from the same time of day on.
- **A week and a month** take the rest at the rate of the last 14 whole days, whichever period those days were in. A
  daily fixed fee is counted once for each day still to start, and a monthly one not at all, as the month already has it.
- **A day and a week with prices known ahead,** from a price sensor with [a forecast](#the-price-forecast), take the rest
  by the hours. An item on that sensor is priced by its known prices and the site's usual consumption at that hour, over
  the last 14 whole days. The other items, and the hours with no price yet, go as the same hour of the day did in those
  days. An item with a separate meter isn't priced ahead, as its consumption isn't in the statistics. Without known
  prices, a day and a week go as above. Without 14 whole days, a day goes by yesterday and a week has no estimate.
- **An hour** takes the rest by the site's usual consumption at that hour over the last 14 whole days, at the known
  prices of the minutes left.

The estimate needs that much history in the statistics. An hour's, a week's and a month's come once the site has 14 whole
days of it, a day's a day after the site was added, and a year's a year after it. Until then the card says when the
estimate will show. The bar under the estimate fills as the estimate is spent, and its mark tells how much of the period
has passed. With the whole previous period in the statistics, the card also shows what that period cost in all and up to
the same point.

An earlier period is compared with the one before it instead, by its cost, its consumption and its average price. The bar
then has both costs on one scale, with the mark at the one before.

### The chart

A day is drawn by its hours, a week and a month by their days and a year by its months, each bar stacked by element.
On a site with [income](#income), the side that counts up is stacked over zero and the other under it, with a mark at
each bar's net. The bar under way is paler. The cost's scale is on the left. A fixed fee of a period longer than a bar's
belongs to no single bar, so it is left out of the bars. The period's total says under it how much it holds in fixed
fees.

An hour is drawn by its prices, such as by quarters. The statistics have an hour's costs only whole, so they are divided
by what the meter used in each part and by the price then. That takes the meter's own five-minute statistics, which Home
Assistant keeps only as long as its history, and the prices, which the integration keeps for 7 days. An hour older than
those has its figures and an empty chart.

The first day or month usually has only the part of it since the site was added, so its bar is lower than the others.
`show_partial: false` leaves such a bar and its part of the line out of the chart. The totals still have it, and it is
always drawn while it is the period under way.

An item removed from the site stays in the earlier periods it has history in, listed under Removed items. The periods
under way leave it out at once, and have it again once they have ended. It is left out of the average price, as the
card can't tell whether it was a fixed fee.

Pointing at a bar shows its cost by element and its consumption. Pressing a bar opens its own period, such as a day
of a month, when the site follows that period and the card shows the period switch. On a touch screen the first press
shows the bar's figures and the second opens its period.

A line over the bars follows the consumption, so a dear hour with little use stands apart from a cheap one with much.
It is drawn by what was used per hour, on a scale of its own on the right. For energy in
kWh that is the power in kW. The line is finer than the bars where the history allows. A week's line goes by the hour.
A day's and an hour's go by five minutes, from the meter's own statistics, which Home Assistant keeps that fine only for
as long as it keeps its history, and only for a meter with a state class. Other days go by the hour. The line is
see-through, so the bars show under it. Its colour is the text's, or the theme's `--utility-cost-usage-color`.

### Colours

Each element has a colour of its own, in the bill, the chart and the share bar. An item picked in the options gets a
shade of its element's colour, and the rest of the element stays in the element's own.

The card's `colors` option sets an element's colour, in the editor under Element colours. By hand it is written by
the elements' ids, each with one of Home Assistant's named colours, such as `teal` or `deep-orange`, or any CSS colour:

```yaml
colors:
  01JEXAMPLEENERGY000000000: teal
  01JEXAMPLETRANSFER0000000: "#8e24aa"
```

An income element without one gets the income colour, and a cost element one of four colours, used in turn among
the cost elements. Each can be set in a theme.

| Variable                      | Default                           |
| ----------------------------- | --------------------------------- |
| `--utility-cost-color-1`      | the theme's `--primary-color`     |
| `--utility-cost-color-2`      | Home Assistant's `--purple-color` |
| `--utility-cost-color-3`      | the theme's `--success-color`     |
| `--utility-cost-color-4`      | the theme's `--warning-color`     |
| `--utility-cost-income-color` | the theme's `--success-color`     |

### Sizes

The card takes a whole section. The compact layout without a chart fits in half of one.

On automatic rows in a sections view, the card ends on whole rows, and the chart takes the room left over. Without a
chart, it goes between the bill's lines and the card's parts. The card's height goes by its options and the site, and
stays the same from one period to the next, apart from the bill, whose items vary. A bill taller than `list_rows` scrolls, unless setting its lines a little closer is enough for it to fit.

Held to a number of rows, in the layout tab or with `rows`, the card scrolls the bill, and then draws the chart lower. A
card held taller has a taller chart. The line is always one row.

## Utility price card

<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/price-card-light.png#gh-light-mode-only" width="510" alt="The price card with the price now and its Energy and Transfer, a chart of the known prices by the hour with a dashed line of what was predicted, the cheapest, average and most expensive price ahead, and a chart of the prices predicted for the next five days">
<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/price-card-dark.png#gh-dark-mode-only" width="510" alt="The price card with the price now and its Energy and Transfer, a chart of the known prices by the hour with a dashed line of what was predicted, the cheapest, average and most expensive price ahead, and a chart of the prices predicted for the next five days">

A second card, in the same file, for a site with a price sensor whose forecast the integration can read. It shows the
current price and its elements, the known prices as bars, and the cheapest and the most expensive time ahead with the
average price. Pointing at a bar, or tapping it, shows its prices.

The cheapest and the most expensive time are as long as you need, such as two hours for a dishwasher. The buttons over
them change the length, and `stretch_minutes` sets the one shown first. Both are looked for in the hours the chart shows,
from the current time on, and the average and the median are counted from the same hours. Pointing at a figure shows in
the chart where it is.

`layout: line` is one row with the price now and the cheapest time ahead. Pressing it opens the full card in a dialog.

With a price prediction sensor set on the item, it shows the prediction further ahead in a chart of its own, and over
the known prices a dashed line of what was predicted, with how much it missed by on average. Each prediction is the
last one seen before the price came out. The integration keeps 7 days of past prices and predictions.

A switch chooses between the site's whole price and the elements a price sensor moves alone.

The bars can be coloured by thresholds instead of by element, judged by the whole price or by one element's. They can
also be split by element, with the elements that aren't judged in grey.

<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/price-card-thresholds-light.png#gh-light-mode-only" width="420" alt="The price card with the price of Energy alone, its bars, current price and tiles green, amber or red by thresholds at 12 and 20 cents">
<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/price-card-thresholds-dark.png#gh-dark-mode-only" width="420" alt="The price card with the price of Energy alone, its bars, current price and tiles green, amber or red by thresholds at 12 and 20 cents">
<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/price-card-split-light.png#gh-light-mode-only" width="420" alt="The price card with the whole price, its bars split into Energy in the threshold's colour and Transfer in grey">
<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/price-card-split-dark.png#gh-dark-mode-only" width="420" alt="The price card with the whole price, its bars split into Energy in the threshold's colour and Transfer in grey">

On an electricity production site the card shows what is paid, without the match, as the prediction is of the total
cost.

Once the known prices have ended, such as when the price sensor's source is down, the card says when, and shows the
prediction from the current time on.

### Spot prices on a fixed contract

The card needs an item of kind sensor, so on a site whose prices are all fixed it has nothing to show. To follow the
spot price and its prediction anyway, add a site of its own for them:

1. Add a site, named Spot prices for example, with the same meter and the price unit you want.
2. Remove its Transfer element, and give Energy the tax rate the price is shown with.
3. Add an item of kind sensor to Energy, with the price sensor, and the price prediction sensor if you have one.
4. Add a price card and choose the new site.

The site's cost sensors show what the consumption would have cost at the spot price. They aren't part of your bill, so
leave the site out of cards and totals meant for it.

With `show_chart: false` and `prediction_start: now`, one chart has both the known prices and the prediction after them:

<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/price-card-from-now-light.png#gh-light-mode-only" width="420" alt="The price card with the spot price now, the cheapest, average and most expensive price ahead, and one chart from now on, the known prices first and after a line the predicted ones in a paler colour">
<img src="https://raw.githubusercontent.com/jesmak/utility_cost_tracker/main/docs/images/price-card-from-now-dark.png#gh-dark-mode-only" width="420" alt="The price card with the spot price now, the cheapest, average and most expensive price ahead, and one chart from now on, the known prices first and after a line the predicted ones in a paler colour">

### Price card options

Add **Utility price** from the card picker and choose the site. The options can also be written by hand, and
`rows` and `height` only by hand.

| Option              | Type    | Description                                                                                                                                                                                                                                                                                                                            | Default            |
| ------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `type`              | string  | `custom:utility-price-card`                                                                                                                                                                                                                                                                                                            | required           |
| `site`              | string  | The site's config entry. The editor lists the sites by name                                                                                                                                                                                                                                                                            | required           |
| `layout`            | string  | `full` or `line`                                                                                                                                                                                                                                                                                                                       | `full`             |
| `title`             | string  | A title in place of the site's name. A space hides it                                                                                                                                                                                                                                                                                  | the site's name    |
| `icon`              | string  | An icon in place of the utility's own                                                                                                                                                                                                                                                                                                  | the utility's icon |
| `scope`             | string  | What is shown first, or always without the switch. `all` is the whole price, `changing` the elements a price sensor moves alone                                                                                                                                                                                                        | `all`              |
| `show_toggle`       | boolean | The switch between the two, on a site with both kinds of elements                                                                                                                                                                                                                                                                      | `true`             |
| `show_current`      | boolean | The current price                                                                                                                                                                                                                                                                                                                      | `true`             |
| `show_split`        | boolean | The current price by element, unless the charts' bars are coloured by thresholds and not split                                                                                                                                                                                                                                         | `true`             |
| `show_chart`        | boolean | The chart of known prices                                                                                                                                                                                                                                                                                                              | `true`             |
| `show_match`        | boolean | What was predicted, as a line over the known prices, and how much it missed by                                                                                                                                                                                                                                                         | `true`             |
| `chart_rows`        | number  | The chart's height with its axis, in rows of a sections view, from 1 to 4                                                                                                                                                                                                                                                              | `2`                |
| `show_cheapest`     | boolean | The cheapest time ahead                                                                                                                                                                                                                                                                                                                | `true`             |
| `show_mean`         | boolean | The average price ahead                                                                                                                                                                                                                                                                                                                | `true`             |
| `show_median`       | boolean | The median price ahead                                                                                                                                                                                                                                                                                                                 | `false`            |
| `show_dearest`      | boolean | The most expensive time ahead                                                                                                                                                                                                                                                                                                          | `true`             |
| `show_stepper`      | boolean | The buttons that change how long the cheapest and the most expensive time are                                                                                                                                                                                                                                                          | `true`             |
| `stretch_minutes`   | number  | How long they are at first, in minutes, one of 15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480, 600 and 720                                                                                                                                                                                                                      | `60`               |
| `show_prediction`   | boolean | The prediction chart                                                                                                                                                                                                                                                                                                                   | `true`             |
| `prediction_rows`   | number  | The prediction chart's height with its heading and axis, in rows of a sections view, from 2 to 4                                                                                                                                                                                                                                       | `2`                |
| `show_price_legend` | boolean | What the colours mean, while a chart is shown                                                                                                                                                                                                                                                                                          | `true`             |
| `hours_past`        | number  | Hours shown before the current one                                                                                                                                                                                                                                                                                                     | `6`                |
| `hours_future`      | number  | Hours shown from the current one on, as far as the prices are known. The cheapest and the most expensive time, the average and the median are from these hours too                                                                                                                                                                     | `24`               |
| `prediction_start`  | string  | Where the prediction chart starts. `known_end` is the end of the known prices, `now` the current hour, `chart_end` the end of the price chart. Any known prices come first, up to a line. Once the known prices have ended, it starts from the current time. `chart_end` is the default, and without the price chart it is `known_end` |                    |
| `show_known_prices` | boolean | With `prediction_start: now`, shows the known prices in the prediction chart. Otherwise what was predicted of them is shown                                                                                                                                                                                                            | `true`             |
| `prediction_days`   | number  | The most days of the prediction chart shown, the first one included. Empty shows all of it                                                                                                                                                                                                                                             |                    |
| `price_soft_max`    | number  | The least the charts' scales reach, in the site's price unit, so that low prices look low. Higher prices grow the scale                                                                                                                                                                                                                |                    |
| `color_by`          | string  | `elements` colours the bars by the elements they are made of, `thresholds` by their price                                                                                                                                                                                                                                              | `elements`         |
| `colors`            | map     | The elements' colours, as in the [cost card](#colours)                                                                                                                                                                                                                                                                                 |                    |
| `thresholds`        | list    | Each a `value` in the site's price unit and a `color`. A bar takes the colour of the highest its price reaches                                                                                                                                                                                                                         |                    |
| `threshold_element` | string  | The id of the element whose price the thresholds judge, whatever the card shows. Empty judges the total                                                                                                                                                                                                                                |                    |
| `grey_others`       | boolean | In a split bar, only the element judged takes the threshold's colour, and the others are grey. With the total, it is the elements a price sensor moves                                                                                                                                                                                 | `false`            |
| `split_thresholds`  | boolean | Splits the bars coloured by thresholds by element, in shades of the threshold's colour                                                                                                                                                                                                                                                 | `false`            |
| `tap_action`        | action  | What a press on the price now does                                                                                                                                                                                                                                                                                                     | `more-info`        |
| `hold_action`       | action  | What holding it does                                                                                                                                                                                                                                                                                                                   | `none`             |
| `double_tap_action` | action  | What a double press on it does                                                                                                                                                                                                                                                                                                         | `none`             |
| `rows`              | number  | The card's height in rows of a sections view, where there is no layout tab                                                                                                                                                                                                                                                             |                    |
| `height`            | number  | The card's height in pixels, where whole rows don't fit the view. `rows` wins over it                                                                                                                                                                                                                                                  |                    |

A press on the price now opens the site's price sensor, and the actions change it as in the
[cost card](#tap-hold-and-double-tap). Held to a height lower than its content, the card draws its charts lower. The
dashed line's colour is the text's, or the theme's `--utility-price-predicted-color`.

## Examples

An electricity contract on the spot price in Finland, with day and night transfer. The site follows
`sensor.example_meter_energy_import`, with prices typed in hundredths of the currency, here cents. Both elements have a
tax rate of 25.5.

| Element  | Item            | Kind      | Price                                              | Includes tax | When           |
| -------- | --------------- | --------- | -------------------------------------------------- | ------------ | -------------- |
| Energy   | Spot price      | sensor    | the Nord Pool price sensor (€/kWh), multiplier 100 | no           | always         |
| Energy   | Margin          | constant  | 0.49                                               | yes          | always         |
| Energy   | Monthly fee     | fixed fee | 3.99 per month                                     | yes          |                |
| Transfer | Day transfer    | constant  | 3.1                                                | no           | 07:00–22:00    |
| Transfer | Night transfer  | constant  | 1.6                                                | no           | at other times |
| Transfer | Electricity tax | constant  | 2.8                                                | yes          | always         |
| Transfer | Basic fee       | fixed fee | 12.50 per month                                    | yes          |                |

Transfer usage before tax this month is then the whole transfer, day and night together, Day transfer this month and
Night transfer this month show them apart, and Total this month is the month's bill so far.

A seasonal transfer tariff has a winter weekday price and another at other times.

| Element  | Item           | Kind     | Price | When                                               |
| -------- | -------------- | -------- | ----- | -------------------------------------------------- |
| Transfer | Winter weekday | constant | 4.2   | 07:00–22:00, Monday to Saturday, November to March |
| Transfer | Other times    | constant | 1.9   | at other times                                     |

A water bill has wastewater billed on the whole volume and a yearly basic fee. Its prices are typed in the currency, and
the element's tax rate is 24.

| Element | Item       | Kind      | Price       | Includes tax |
| ------- | ---------- | --------- | ----------- | ------------ |
| Water   | Water      | constant  | 1.85        | no           |
| Water   | Wastewater | constant  | 2.40        | no           |
| Water   | Basic fee  | fixed fee | 96 per year | no           |

A water heater that is on during the cheapest hours, with a cheapest hours named Water heater on the site Example home.

```yaml
alias: Water heater in the cheapest hours
triggers:
  - trigger: state
    entity_id: binary_sensor.example_home_water_heater_cheapest_hours_now
    to: ["on", "off"]
actions:
  - action: "switch.turn_{{ trigger.to_state.state }}"
    target:
      entity_id: switch.example_water_heater
```

## Upgrading from 1.x

The sensors, the statistics and the sites carry over as they are. Only the cards change, and a card with an option that
is gone shows an error naming it until the option is removed.

| Removed                          | Instead                                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `height_mode: fixed`             | `height` alone, or `rows`                                                                                         |
| `height_mode: max`, `max_height` | `list_rows`, which limits the cost card's bill. The price card has its charts' `chart_rows` and `prediction_rows` |
| `row_step`                       | nothing, as the cards always end on whole rows                                                                    |
| `scroll_indicator`               | nothing, as a bill that scrolls always has a fade and a scrollbar                                                 |
| `show_tiles: false`              | `show_cheapest`, `show_mean` and `show_dearest`, each `false`                                                     |

A cost card that had the period switch, the arrows, the estimate and the bill off fits `layout: compact`, which is made
for that.

Some defaults have changed too.

- The cost card shows the share bar. `show_share: false` takes it away.
- The price card shows 24 hours ahead rather than all that is known. `hours_future: 48` shows up to two days.
- The cheapest and the most expensive price, and the average, are from the hours the chart shows.

## Data

The integration uses no outside service. It reads the sensors it is given and counts from the moment a site is added,
so the totals start from zero then and have no history from before it.

## Translating

The integration's texts are in `custom_components/utility_cost_tracker/translations/`, one JSON file per language,
named by its language code, such as `en.json` and `fi.json`. To add a language, copy `en.json` to the new language's
code and translate the values.

The utility cost card's texts are in `frontend/src/localize/languages/`, in the same way. The card finds a new file by
itself and uses it when Home Assistant is set to that language. A text left out falls back to English. A file may
name a region, such as `pt-br.json`. It is used for `pt-BR`, falling back to a file for the language alone (`pt.json`),
and then to English.

## Development

Requires Python 3.14, the version the current Home Assistant needs.

```
python3.14 -m venv .venv
.venv/bin/pip install -r requirements_test.txt
.venv/bin/ruff check . && .venv/bin/ruff format --check . && .venv/bin/pytest
```

| Path                                                      | What it contains                                     |
| --------------------------------------------------------- | ---------------------------------------------------- |
| `custom_components/utility_cost_tracker/tariff.py`        | The bill's arithmetic, free of Home Assistant        |
| `custom_components/utility_cost_tracker/tracker.py`       | A site's meters, clock and storage                   |
| `custom_components/utility_cost_tracker/cheapest.py`      | Choosing the cheapest hours                          |
| `custom_components/utility_cost_tracker/sensor.py`        | The cost and price sensors                           |
| `custom_components/utility_cost_tracker/binary_sensor.py` | Whether the cheapest hours are under way             |
| `custom_components/utility_cost_tracker/history.py`       | The long-term statistics of every item               |
| `custom_components/utility_cost_tracker/websocket.py`     | A site as a card reads it                            |
| `custom_components/utility_cost_tracker/config_flow.py`   | The site, its cost elements and its items            |
| `custom_components/utility_cost_tracker/card.py`          | Serving the card and its dashboard resource          |
| `custom_components/utility_cost_tracker/www/`             | The built card, committed                            |
| `frontend/`                                               | The card's source, TypeScript and lit                |
| `tests/`                                                  | Tests, run with pytest and made-up meters and prices |

The card is a project of its own in `frontend/`, and takes its version from the integration's `manifest.json`. Its
checks need Node 22.13 or newer.

```
cd frontend
npm install
npm run check
```

`npm run check` type-checks, lints, checks the formatting, runs the tests and builds the card into
`custom_components/utility_cost_tracker/www/`. A pre-commit hook refuses a built card that the staged sources don't
build to. Switch it on once per clone with `git config core.hooksPath .githooks`.

## Contributing

Pull requests are welcome. Open them against the `dev` branch, where the work for the next release is collected.
`main` holds the latest release and moves only when a new one is made, so this README always describes the released
version.

## Support

Hey dude! Help me out for a couple of :beers: or a :coffee:!

[![coffee](https://www.buymeacoffee.com/assets/img/custom_images/black_img.png)](https://www.buymeacoffee.com/jesmak)

## License

MIT, see [LICENSE](LICENSE).

[releases-shield]: https://img.shields.io/github/release/jesmak/utility_cost_tracker.svg?style=for-the-badge
[release-date-shield]: https://img.shields.io/github/release-date/jesmak/utility_cost_tracker?style=for-the-badge
[releases]: https://github.com/jesmak/utility_cost_tracker/releases
[downloads-shield]: https://img.shields.io/github/downloads/jesmak/utility_cost_tracker/total.svg?style=for-the-badge
[marketplace-shield]: https://img.shields.io/badge/Marketplace-Custom-orange.svg?style=for-the-badge
[marketplace]: https://my.home-assistant.io/redirect/marketplace_repository/?owner=jesmak&repository=utility_cost_tracker&category=integration
[license-shield]: https://img.shields.io/github/license/jesmak/utility_cost_tracker.svg?style=for-the-badge
