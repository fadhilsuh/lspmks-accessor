# Design

Visual rules for this prototype. **Token values live in one place: the `:root` and `.dark` blocks of `apps/web/src/app/globals.css`.** This file records the decisions around them; it does not copy the values.

The skeleton starts on shadcn's default neutral tokens and Geist. To give a prototype its own look:

1. Edit the CSS variables in `apps/web/src/app/globals.css` (`--primary`, `--radius`, …).
2. Change the font in `apps/web/src/app/layout.tsx` (`next/font`).
3. Fill in the sections below, then open `/design-system` in the dev server to check every component.

## Overview

<!-- The feel in two or three sentences (calm, dense, playful…), and the reference products. -->

## Color

<!-- What each semantic token is for (primary = main action only, destructive = irreversible, …). Use tokens, never raw hex, in components. -->

## Typography

<!-- Fonts, the sizes in use (Tailwind's scale unless you add your own), and where each one goes. -->

## Components

<!-- Rules per component: button variants and when to use them, badges per status, dialog vs. page, empty states. -->

## Do's and don'ts

<!-- Short list of rules reviewers check. -->

## Rules that always hold

- Colors come from tokens (`bg-primary`, `text-muted-foreground`), never raw values.
- Class names are merged with `cn` from `@/shared/lib/cn`.
- New UI first reuses `shared/ui/`, then adds a shadcn primitive, then writes a feature component.
- Every input has a label; errors use `aria-invalid` and `aria-describedby`.
