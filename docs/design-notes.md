# Design notes — Basant Sky Duel

## The fantasy
One minute on a rooftop at Basant: your kite against every rival in the sky.
The shout when a string is cut — "bo kata!" — is the reward loop.

## Core decisions
- **Cut rules are readable.** Diving, being clearly faster, or dropping from
  above wins a crossing; a slow head-on crossing loses. The player always
  knows why they won or lost, and the how-to card states the rule plainly.
- **Tension is the risk dial.** Speed, wind and diving all pull on the string.
  The meter turns amber, then red; red held for about a second snaps the dor.
  This stops "hold dive forever" from being the only strategy.
- **Wind is a character.** Gusts are announced, push every kite (clouds and
  strings show it too), and raise tension, so the sky itself changes the plan.
- **Golden kite is the chase.** Rare (about 1 in 8 spawns), worth 300, it
  pulls the player into risky crossings they would otherwise skip.
- **Three kites, no timer.** Sessions end by skill, not by clock; levels add
  rivals and speed every 5 cuts.

## Visual direction
Sunset gradient sky, silhouetted rooftops with water tanks and TV antennas,
two-tone diamond kites with bow tails, white dor strings sagging to rooftop
anchors, cut bursts as paper particles. All drawn in canvas; the social
preview is drawn preview art in the same style, not a screenshot.

## Accessibility
Keyboard, mouse and touch drag; pause with P or the button; large HUD;
tension shown as a bar plus a red ring around the kite; messages announce
gusts, cuts and losses in text, not colour alone.
