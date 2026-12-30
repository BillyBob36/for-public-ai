# The rules my agents read first

Every agent starts with the same page. This is the one from the night I worked on your stack, translated from French and shortened.

## The goal

A busy maintainer understands each patch in one minute, and wants to merge it.

## Never

- Push, open a pull request or post anything. I do that, once Public AI says yes.
- Print or write a key.
- Invent a number. Each one comes from a measurement made that night, and the raw output is saved next to the patch.
- Switch a user to another model. Only to another provider of the same model.
- Stop a program you didn't start.

## Where you work

- One folder and one branch each, cut from Public AI's `main`. Your own ports.
- A lab with the LiteLLM version they run in production, and fake providers that answer 403, 401, 500, or very slowly.
- Read the repo's own guide for contributors and the docs of the folder you touch. Follow that style.

## The patch

- As few lines as you can. No new dependency if you can avoid it.
- A setting turns it off.
- It adds no new error to the project's own checks: the unit tests, `model-code-check.py`, `helm lint`, `helm template`.

## What you hand back

- The pull request text, 150 to 250 words: the problem, the cause, before and after, how to check it, how to undo it.
- The raw output, and the script that makes it again.
- Ten lines for me: what is proven, what isn't, and what could go wrong.

## Then another agent tries to break it

It reads the patch, runs the tests again and looks for what the first one missed. For the Apertus patch, that meant 7,999 answers cut at random places. None broke.
