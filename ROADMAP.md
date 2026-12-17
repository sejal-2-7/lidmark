# Roadmap

The question behind all of this: how can a delivery system with no computers
be right every day? Each session answers a part of it, and ends with
something to look at.

The numbers are from this repository on a two-core machine, city number 1.

## First four sessions

### 1. Design the code (4 to 5 hours)

Today the code is written by hand. The engine should design it: which marks
to paint, who reads which, and where to add a sorting step, so that nobody
has to learn more than a set number of rules.

- **Now:** in the metro, platform crews learn 885 rules between them for 322
  piles. The longest card has 77 rules, and no choice of marks alone can
  shorten it, because there really are 77 piles. It takes another sorting
  step, which costs time and one more mark.
- **Done when:** with a limit of 20 rules per person, the metro still delivers
  all 20,000 boxes before lunch. On hundreds of tiny towns, the number of
  marks equals the best found by trying every code.
- **See it:** move the limit up and down, and watch marks, cards and arrival
  times change.

### 2. A bad day (4 to 5 hours)

Scratched lids, misread marks, a missed train, a carrier who is ill. First
make them happen, then design codes that cope.

- **Now:** with a wrong mark painted on 26 of 2,400 lids: wrong floor, 18
  lunches go to the wrong desk without anybody noticing. Wrong carrier, and 7
  boxes that had nothing wrong with them miss out too.
- **Done when:** no single misread mark can send a box to the wrong desk
  unnoticed, checked for every mark on every lid. Most damaged boxes still
  arrive before lunch, and the cost in extra paint is shown.
- **See it:** scratch a mark on a lid and follow how the box is rescued.

### 3. The empties come home (3 to 4 hours)

In the afternoon everything runs backwards, with the same paint.

- **Now:** the lid names the home station, but not the collector or the door.
- **Done when:** every box is back at its own door, using one set of marks for
  both directions, and the designer from session 1 counts both.
- **See it:** one box's whole day, out and back.

### 4. The whole city (3 to 4 hours)

200,000 boxes, about the size often given for the real service.

- **Now:** 6.5 seconds and 560 MB. Crews of four at the interchanges cannot
  keep up, and 7,624 boxes miss their carrier.
- **Done when:** under 1.5 seconds and 200 MB, with exactly the same journeys
  as the slow version. Crews are sized by the planner, every box arrives, and
  the page never freezes.
- **See it:** press a button and watch 200,000 lunches go out.

## Later

- **A code that lives.** Customers join, move and leave. Keep the code working
  while repainting as few lids as possible.
- **Where accuracy comes from.** Take away one habit at a time (carriers who
  know their customers, boxes counted twice) and measure how many errors each
  one was catching.
- **Two codes side by side**, on the same city and the same bad day.
- **Full trains and crates**, and crews who can swap places.
- **Draw your own city**, or build one from an open map.
- **Learning curve.** New people make more mistakes on longer cards. Find the
  memory limit that loses the fewest lunches.
- **Print it.** Lids and rule cards on paper, to play the morning as a game.
