<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Shared components and the foundation (W1-FOUND)

The kit every product screen is built from, and a newer set of foundation components that only the gallery uses. Small helpers move VoiceOver to page titles and speak results.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Shared UI kit (ui.tsx)

- Map id: `shared.ui-kit`
- How you get there: Imported by every product screen
- Reachable: Shipped
- Source: [features/shared/ui.tsx](../src/features/shared/ui.tsx), [features/shared/customization/resolver.ts](../src/features/shared/customization/resolver.ts)
- States: screen; nav; footer; rows; sheet; fields; notice; account theme, spacing, corners and font scale; selected choice with secondary detail on a tinted surface; footer scrolls with the page at large text sizes; headings grow with the text size until their longest word fills the line
- Test ids: `a-back` `a-wordmark` `a-question` `a-step` `a-open-mat-art` `a-footer` `a-continue` `a-footer-secondary` `a-mic` `a-source` `a-sources`

## Training parts (parts.tsx)

- Map id: `shared.training-parts`
- How you get there: Workout, Today, Progress screens
- Reachable: Shipped
- Source: [features/training/parts.tsx](../src/features/training/parts.tsx)
- States: set row states; target table; empty block; skeleton

## Icons

- Map id: `shared.icons`
- How you get there: Cues, plans, workout, voice sheet, kit
- Reachable: Shipped
- Source: [features/shared/icons.tsx](../src/features/shared/icons.tsx)
- States: icon set

## Saving edits from answer sheets

- Map id: `shared.edits`
- How you get there: Used by the Settings and Account answer sheets
- Reachable: Shipped
- Source: [features/shared/edits.tsx](../src/features/shared/edits.tsx)

## FieldError (inline errors, reached through the kit)

- Map id: `shared.field-error`
- How you get there: TextAnswer and StepperField errors
- Reachable: Shipped
- Source: [features/shared/inline.tsx](../src/features/shared/inline.tsx)
- States: message shown; no message

## FoundationProvider and ShellStack (not mounted)

- Map id: `shared.foundation-provider`
- How you get there: Gallery pages only
- Reachable: Web design gallery only
- Source: [features/shared/foundation.tsx](../src/features/shared/foundation.tsx)
- States: unmounted in the product

## Toast (not mounted)

- Map id: `shared.toast`
- How you get there: Gallery foundation page only
- Reachable: Web design gallery only
- Source: [features/shared/toast.tsx](../src/features/shared/toast.tsx)
- States: host; action; dismiss
- Test ids: `toast-host` `toast-action` `toast-dismiss`

## Motion primitives, transitions and continuity (not mounted)

- Map id: `shared.motion`
- How you get there: Gallery foundation page only
- Reachable: Web design gallery only
- Source: [features/shared/motionPrimitives.tsx](../src/features/shared/motionPrimitives.tsx), [features/shared/motionProvider.tsx](../src/features/shared/motionProvider.tsx), [features/shared/motionFeedback.tsx](../src/features/shared/motionFeedback.tsx), [features/shared/motionTransitions.tsx](../src/features/shared/motionTransitions.tsx), [features/shared/motionContinuity.tsx](../src/features/shared/motionContinuity.tsx)
- States: press; entrance; completion moment; tab transition; stack transition

## Light surfaces (not mounted)

- Map id: `shared.light`
- How you get there: Gallery foundation page only
- Reachable: Web design gallery only
- Source: [features/shared/light.tsx](../src/features/shared/light.tsx)
- States: backdrop; surface; sheen

## PaperFigure and the paper rig (not mounted)

- Map id: `shared.paper-figure`
- How you get there: Gallery foundation and figure pages only
- Reachable: Web design gallery only
- Source: [features/shared/illustration.tsx](../src/features/shared/illustration.tsx), [features/shared/figure/PaperRigSvg.tsx](../src/features/shared/figure/PaperRigSvg.tsx)
- States: still pose; authored loop; fallback; celebrate

## Large-text handling (system Dynamic Type)

- Map id: `shared.text-scale`
- How you get there: System text size
- Reachable: Shipped
- Source: [variants/a/theme.ts](../src/variants/a/theme.ts)
- States: standard; large (font scale at or above 2)

## Title focus, spoken results and settled buttons

- Map id: `shared.screen-focus`
- How you get there: Used by the product screens
- Reachable: Shipped
- Source: [features/shared/screenFocus.tsx](../src/features/shared/screenFocus.tsx), [features/shared/announce.ts](../src/features/shared/announce.ts), [features/shared/Settled.tsx](../src/features/shared/Settled.tsx), [features/shared/fitText.ts](../src/features/shared/fitText.ts)
- States: VoiceOver goes to a new page’s title; sheet title on presentation and page title on dismissal; sheets open without sliding with Reduce Motion; hidden workouts stay quiet; new buttons ignore touches briefly; results spoken

## Build stamp and service check

- Map id: `shared.build-info`
- How you get there: Bottom of Settings in development builds; The sign-in screen until the server has answered
- Reachable: Shipped
- Source: [features/shared/BuildInfo.tsx](../src/features/shared/BuildInfo.tsx)
- Test ids: `form-build-stamp` `form-service-status`
