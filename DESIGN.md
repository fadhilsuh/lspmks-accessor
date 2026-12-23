# Design

Visual rules for this prototype. **Token values live in one place: the `:root` and `.dark` blocks of `apps/web/src/app/globals.css`.** This file records the decisions around them; it does not copy the values.

## Overview

LSP MKS brand: warm cream background, deep red actions. Calm, data-dense, light theme only. The logo is `public/lsp-mks-logo.png`.

## Color

- `primary` (red): the one main action of a block, and the active navigation item.
- `secondary` / `accent` (soft rose): explanations, AI reasoning, selected states.
- `success`, `warning`, `destructive`: eligibility, potential, delivery and campaign status. Always with a text label.

## Typography

Geist, on Tailwind's scale: page titles from `PageHeader`, card titles from `Panel`, `text-sm` body, `text-xs` secondary.

## Components

- Blocks are `Panel`; headline numbers are `Stat`; scores are `Meter`; lists are `Table`.
- Filters use `NativeSelect`.
- Anything that sends, assigns or deletes is confirmed (`ConfirmDialog`, or a review step).

## Do's and don'ts

- Never send a message without showing its exact text first.
- Never show CV text to marketing.
- CV upload, comparison and prompt settings stay on certification and admin screens.

## Rules that always hold

- Colors come from tokens (`bg-primary`, `text-muted-foreground`), never raw values.
- Class names are merged with `cn` from `@/shared/lib/cn`.
- New UI first reuses `shared/ui/`, then adds a shadcn primitive, then writes a feature component.
- Every input has a label; errors use `aria-invalid` and `aria-describedby`.
