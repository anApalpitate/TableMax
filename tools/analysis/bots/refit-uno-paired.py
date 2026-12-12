"""Fit a paired-leaf UNO policy using the original command-line entry point."""

from pathlib import Path
import runpy

if __name__ == "__main__":
    runpy.run_path(str(Path(__file__).with_name("refit-paired-policy.py")))["main"]("uno")
