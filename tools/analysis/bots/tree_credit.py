"""Attribute complete episode returns to a small number of binary policy decisions.

Outcome index m is the return when opportunity k is enabled by bit k of m.
Earlier choices may change the states reached later. If the episode ends before
an opportunity, all entries that differ only in the unused bits must carry the
same observed return. The caller verifies the trajectories and their prefixes.
"""

import argparse
import json
import math
from pathlib import Path


class OutcomeTree:
    def __init__(self, outcomes):
        self.outcomes = tuple(outcomes)
        size = len(self.outcomes)
        if not size or size & (size - 1):
            raise ValueError("The number of outcomes must be a positive power of two")
        if not all(isinstance(value, (int, float)) for value in self.outcomes):
            raise ValueError("Every outcome must be a finite numeric return")
        try:
            self.outcomes = tuple(float(value) for value in self.outcomes)
        except OverflowError as error:
            raise ValueError("Outcome exceeds floating-point range") from error
        if not all(math.isfinite(value) for value in self.outcomes):
            raise ValueError("Every outcome must be a finite numeric return")
        if not math.isfinite(max(self.outcomes) - min(self.outcomes)):
            raise ValueError("The difference between returns exceeds floating-point range")
        self.depth = size.bit_length() - 1

    def shapley(self):
        """Average each opportunity's marginal return over all insertion orders."""
        credits = []
        for slot in range(self.depth):
            bit = 1 << slot
            credits.append(
                math.fsum(
                    (self.outcomes[mask | bit] - value)
                    / (self.depth * math.comb(self.depth - 1, mask.bit_count()))
                    for mask, value in enumerate(self.outcomes)
                    if not mask & bit
                )
            )
        return credits

    def paired_advantage(self, slot, prefix, continuation_probability=0.5):
        """Allow versus veto at this prefix, with matched later policy choices."""
        if not isinstance(slot, int) or not 0 <= slot < self.depth:
            raise ValueError("The opportunity is outside the tree")
        if not isinstance(prefix, int) or not 0 <= prefix < (1 << slot):
            raise ValueError("The prefix must contain only earlier choice bits")
        if not 0 <= continuation_probability <= 1:
            raise ValueError("Continuation probability must be between zero and one")

        later = self.depth - slot - 1
        terms = []
        for suffix in range(1 << later):
            enabled = suffix.bit_count()
            weight = continuation_probability**enabled * (
                1 - continuation_probability
            ) ** (later - enabled)
            veto = prefix | (suffix << (slot + 1))
            allow = veto | (1 << slot)
            terms.append(weight * (self.outcomes[allow] - self.outcomes[veto]))
        return math.fsum(terms)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="JSON array of returns in mask order")
    parser.add_argument("--slot", type=int, help="Zero-based opportunity to compare")
    parser.add_argument("--prefix", type=int, default=0, help="Earlier choice bits")
    parser.add_argument("--continuation-probability", type=float, default=0.5)
    args = parser.parse_args()
    try:
        returns = json.loads(args.input.read_bytes())
        if not isinstance(returns, list):
            raise ValueError("Expected a JSON array")
        tree = OutcomeTree(returns)
        report = {
            "opportunities": tree.depth,
            "allMinusNone": tree.outcomes[-1] - tree.outcomes[0],
            "shapley": tree.shapley(),
        }
        if args.slot is not None:
            report["pairedAdvantage"] = tree.paired_advantage(
                args.slot, args.prefix, args.continuation_probability
            )
        elif args.prefix or args.continuation_probability != 0.5:
            raise ValueError("Use --slot to request a conditional comparison")
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(json.dumps(report, allow_nan=False))


if __name__ == "__main__":
    main()
