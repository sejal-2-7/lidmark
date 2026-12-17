# Lidmark

Every working morning in Mumbai, dabbawalas carry home-cooked lunches from
kitchens to office desks. Nobody scans a barcode. Each lid carries a few
painted marks, and everyone who touches the box reads only the marks they
need.

I have lived in Mumbai and used that service, and I always wondered how it
could be so accurate, every single day. Lidmark is how I want to find out: an
engine that takes a city, works out what has to be painted on the lids, and
runs the morning to see whether every lunch gets home.

![Following one box through the city](docs/follow.png)

## Try it

Node 20.11 or newer. There is nothing to install and nothing to build.

```sh
npm start                             # the map, on http://127.0.0.1:4370
node src/cli.js day                   # run one morning of 2,400 boxes
node src/cli.js follow T12            # one box, from door to desk
node src/cli.js day --without to      # leave a mark off and see what breaks
node src/cli.js card --size metro     # the longest lists people must learn
node src/cli.js help
```

On the page, step through a box's journey with Next, choose a station to see
its rule card, or untick a mark to take it off every lid.

## How it works

A morning has five parts, and each one is a plain function you can run alone.

| Part | What it does |
| --- | --- |
| `src/city` | Makes up a city with railways, homes and offices, or reads one from a file. Finds the trains to take. |
| `src/plan` | Gives every box a collector and a carrier, at most 35 boxes each. Writes down the right decision at every place where somebody reads the lid. |
| `src/code` | Paints the lids, then works out each person's rule card: "when the lid shows this, put it there". |
| `src/sim` | Runs the morning on a clock, with trains, sorting time, cycling and stairs. |
| `src/view` | Tells what happened in plain sentences. |

Two ideas hold it together.

**The people in the simulation never see an address.** They have the homes on
their round, a rule card and the lid. The types leave the addresses out, and a
test moves every customer to a new office after the lids are painted and
checks that not a single box behaves differently. If a box reaches the right
desk, the paint did it.

**A code is right or wrong before anybody sets out.** If two boxes look the
same to somebody who has to treat them differently, the code is ambiguous at
that spot. Lidmark finds every such clash while it writes the cards. With no
clashes and enough time, every box arrives.

A code costs two things: paint, and memory. Memory is counted as the number
of rows on a card. A floor number costs nothing, because 7 already means
floor 7.

## What the hand-made code is like today

The code in this version is written by hand: home station, office station,
carrier's sign, building letters, floor. It delivers everything on a normal
day, but it is not a clever code. In the made-up metro of 20,000 boxes:

- One platform crew learns 26 rules to make only 2 piles.
- The busiest office station has 77 carriers, so 77 signs to know.
- Nobody reads the home station mark on the way to the office.
- If a floor number is misread, the lunch often goes to the wrong desk and
  nobody notices.

[ROADMAP.md](ROADMAP.md) is about fixing this.

## Checks

```sh
npm install          # only TypeScript, for the type check
npm run check        # strict type check and 37 tests
npm run bench        # time and memory, up to 200,000 boxes
npm install --no-save playwright && npm run test:browser
```

The tests compare routes with trying every way, clashes with comparing every
pair of boxes, and the simulation with a second, much simpler program that
follows the cards by hand. They do so in small odd cities, for all 32 ways of
leaving marks off.

## Limits

- Mornings only. The empty boxes do not travel home yet.
- Nothing goes wrong by itself: no late trains, scratched lids or absent
  carriers.
- A box is delivered to a floor. The people there pick out their own.
- Trains and crates are never full, and lifts are never busy.
- The page stops responding while it works: half a second for 20,000 boxes.
- At 200,000 boxes, the four-person crews at interchange stations are too slow,
  and some boxes miss their carrier.
- Travel and sorting times are round guesses, in `src/sim/timings.js`.

Everything here is made up: the city, its stations, offices and customers.
The project is inspired by Mumbai's dabbawalas and is not connected to them.
The marks follow the general idea of their code as it is publicly described,
not its details.

## Licence

MIT
