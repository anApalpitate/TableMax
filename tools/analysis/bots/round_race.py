"""Offline continuation values for point races with a clockwise rotating dealer.

Each observed round has one scoring seat and a nonnegative integer award. Seat
zero is the player being evaluated. A dealer's empirical distribution must
come from training openings separated from the opening being scored.
"""

import argparse
import json
from pathlib import Path
from random import Random


class RoundRace:
    def __init__(self, by_dealer, target=500, paths=512, seed=19):
        kernels = [list(rounds) for rounds in by_dealer]
        self.players = len(kernels)
        if self.players < 2 or not all(kernels):
            raise ValueError("Expected at least two seats and samples for each dealer")
        if type(target) is not int or target < 1 or type(paths) is not int or paths < 1:
            raise ValueError("Target and simulation count must be positive integers")
        self.target = target
        positive = False
        for rounds in kernels:
            for winner, points in rounds:
                if type(winner) is not int or not 0 <= winner < self.players:
                    raise ValueError("Unknown round winner")
                if type(points) is not int or points < 0:
                    raise ValueError("Round points must be a nonnegative integer")
                positive |= points > 0
        if not positive:
            raise ValueError("No scoring outcome in training")

        random = Random(seed)
        self._paths = []
        for first_dealer in range(self.players):
            samples = []
            for _ in range(paths):
                dealer = first_dealer
                earned = [0] * self.players
                events = []
                for _ in range(10000):
                    seat, points = random.choice(kernels[dealer])
                    dealer = (dealer + 1) % self.players
                    if points:
                        earned[seat] += points
                        events.append((seat, earned[seat]))
                        # From any nonnegative starting scores, someone must have
                        # won by the time someone wins from an all-zero start.
                        if earned[seat] >= target:
                            break
                else:
                    raise ValueError("The sampled race exceeded 10000 rounds")
                samples.append(events)
            self._paths.append(samples)

    def probability(self, scores, next_dealer):
        """Reuse the same simulated futures for every alternative scoreboard."""
        if len(scores) != self.players or any(type(s) is not int or s < 0 for s in scores):
            raise ValueError("Expected one nonnegative integer score per seat")
        if type(next_dealer) is not int or not 0 <= next_dealer < self.players:
            raise ValueError("Unknown next dealer")
        winners = [s >= self.target for s in scores]
        if sum(winners) > 1:
            raise ValueError("The race must end as soon as one seat reaches the target")
        if any(winners):
            return float(winners[0])

        needed = [self.target - s for s in scores]
        samples = self._paths[next_dealer]
        wins = 0
        for events in samples:
            for seat, total in events:
                if total >= needed[seat]:
                    wins += seat == 0
                    break
        return wins / len(samples)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="JSON with by_dealer and states")
    parser.add_argument("--target", type=int, default=500)
    parser.add_argument("--paths", type=int, default=512)
    parser.add_argument("--seed", type=int, default=19)
    args = parser.parse_args()
    try:
        data = json.loads(args.input.read_bytes())
        race = RoundRace(data["by_dealer"], args.target, args.paths, args.seed)
        values = [
            race.probability(state["scores"], state["next_dealer"])
            for state in data["states"]
        ]
    except (KeyError, OSError, ValueError, TypeError) as error:
        parser.exit(2, f"Invalid race input: {error}\n")
    print(json.dumps({"probabilities": values, "paths": args.paths, "seed": args.seed}))


if __name__ == "__main__":
    main()
