# Recover abandoned profile locks

Status: Done
Owner: Extra maintainers
Updated: 19 December 2026

Linux can reuse a process number after a reboot. Extra used to mistake the new owner for a running desktop.

- [x] Check the local host, thread group, executable and start time before building and again before launch.
- [x] Leave lock acquisition and recovery to ChatGPT. Stop on unreadable or ambiguous ownership.
- [x] Offer profile-specific recovery in the [startup dialog](../../../recovery.py).

Run [the regression tests](../../../test_profile.py) with `python -m unittest test_profile`.
A reused number should reach the native launcher with the lock intact. A live owner must prevent a second launch, even if it starts during preparation.
