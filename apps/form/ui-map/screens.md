<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Every screen

Screens, sheets and in-screen pages drawn by `apps/form`: 137 in all. 85 are in the shipped setup, 37 need a switch, 13 are in the web design gallery and 2 cannot be reached.

"Shipped" means the release build settings in [BUILD.md](../../../BUILD.md), with none of the optional switches set.

## [Shell and navigation](shell-navigation.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Loading and restoring phase | Automatic while the app restores the session or loads the account | [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx) | Shipped |
| Fatal error phase | Automatic when restoring or loading the account fails | [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx) | Shipped |
| Cues: movement list | Settings > Cues; Configured Exercises tab or Today shortcut | [features/shell/FormAccountApp.tsx](../src/features/shell/FormAccountApp.tsx) | Shipped |
| Workout calendar | Configured Calendar tab or Today shortcut | [features/training/Schedule.tsx](../src/features/training/Schedule.tsx) | Shipped |

## [Sign-in and account creation](auth.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Sign-in hub | Automatic when signed out | [features/auth/AuthFlow.tsx](../src/features/auth/AuthFlow.tsx) | Shipped |
| Email sign-in and account creation | Sign-in screen > Continue with email | [features/auth/AuthFlow.tsx](../src/features/auth/AuthFlow.tsx) | Shipped |
| Phone number | Sign-in screen > Continue with phone number | [features/auth/AuthFlow.tsx](../src/features/auth/AuthFlow.tsx) | Switch: server offers phone sign-in |
| Phone code | Phone number > Text me a code | [features/auth/AuthFlow.tsx](../src/features/auth/AuthFlow.tsx) | Switch: server offers phone sign-in |
| Password reset: enter email | Email sign-in > Forgot password? | [features/auth/ForgotPasswordScreen.tsx](../src/features/auth/ForgotPasswordScreen.tsx) | Switch: server offers password reset |
| Password reset: code and new password | Enter email > Email me a code | [features/auth/ForgotPasswordScreen.tsx](../src/features/auth/ForgotPasswordScreen.tsx) | Switch: server offers password reset |

## [Onboarding](onboarding.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Onboarding: name | First screen for a new account | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: age | Continue from name | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: height and weight | Continue from age | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: why pain matters (with sources) | Continue or Skip from height and weight | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: goals | Continue from the pain screen | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: why plans matter (with sources) | Continue from goals | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: training experience | Continue from the plans screen | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: anything to work around | Continue from experience; Leave a starting check that needs a fresh answer | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: injury follow-up | After the injury answer, when it needs a follow-up; Reopen setup after saving details without a worsening answer | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: pause for care | After the injury answers, when they point to care first | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: coach style | After the injury questions | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: starting check (optional) | Continue from coach style, unless an injury needs checking first; Settings > Starting check | [features/baseline/BaselineFlow.tsx](../src/features/baseline/BaselineFlow.tsx) | Shipped |
| Onboarding: first plan | Continue from the starting check, or from coach style when an injury needs checking first | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Onboarding: ready | Last screen; Go to Today | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Sources sheet | "Sources" link on either "why it matters" screen | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Urgent-care sheet | Pause-for-care screen > When to get urgent care | [features/onboarding/OnboardingFlow.tsx](../src/features/onboarding/OnboardingFlow.tsx) | Shipped |
| Voice dictation sheet | Microphone button on the name, experience and injury text fields | [features/onboarding/VoiceSheet.tsx](../src/features/onboarding/VoiceSheet.tsx) | Shipped |

## [Today and the Training tabs](today.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Today | Automatic when signed in; Tab Today; Onboarding > Go to Today | [features/training/screens.tsx](../src/features/training/screens.tsx) | Shipped |
| Coach tab: "not available yet" | Tab Coach, with the adaptive coach switch off | [features/training/screens.tsx](../src/features/training/screens.tsx) | Shipped |

## [Adaptive coach (behind a switch)](coach.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Coach: check-in questions and "Check your answers" | Tab Coach; Coach options > Correct answers | [features/adaptive/CheckIn.tsx](../src/features/adaptive/CheckIn.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` |
| Coach: waiting for options | Coach check-in > confirm the answers | [features/adaptive/AdaptiveCoach.tsx](../src/features/adaptive/AdaptiveCoach.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` |
| Coach: today's options | Automatic once the check-in is answered | [features/adaptive/AdaptiveCoach.tsx](../src/features/adaptive/AdaptiveCoach.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` |
| Coach: safety stop | Automatic when an answer or a tapped warning calls for stopping | [features/adaptive/AdaptiveCoach.tsx](../src/features/adaptive/AdaptiveCoach.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` |
| Coach: session check-in unavailable | Tab Coach with a workout in progress or no usable plan | [features/adaptive/AdaptiveCoach.tsx](../src/features/adaptive/AdaptiveCoach.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` |
| Coach: spoken coaching panel | Nothing: App.tsx supplies no spoken-coaching transport | [features/adaptive/StandardCoach.tsx](../src/features/adaptive/StandardCoach.tsx) | Nobody can reach it |
| Coach: review plan changes | Today's options > choose an option | [features/adaptive/PlanChange.tsx](../src/features/adaptive/PlanChange.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` and `EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES=1` |
| Coach: plan change result and undo | Review plan changes > Apply changes | [features/adaptive/PlanChange.tsx](../src/features/adaptive/PlanChange.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_ADAPTIVE_COACH=1` and `EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES=1` |

## [Workout start and the active workout](workout.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Workout start (tab root) | Tab Workout; Today > the main button | [features/training/screens.tsx](../src/features/training/screens.tsx) | Shipped |
| Active workout | Workout > Start or Resume; Today > Resume workout; Session detail > Resume | [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx) | Shipped |
| All movements sheet | Active workout > all movements button | [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx) | Shipped |
| Edit set sheet | Active workout > a logged set | [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx) | Shipped |
| Remove set confirmation | Edit set sheet > remove | [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx) | Shipped |
| Finish sheet | Active workout > Finish; Finish workout after the last movement | [features/training/WorkoutScreen.tsx](../src/features/training/WorkoutScreen.tsx) | Shipped |
| Leave workout sheet | Active workout > Back, when a set is not stored on this phone, a finish is not confirmed, or refused sets are kept | [features/training/leaving.tsx](../src/features/training/leaving.tsx) | Shipped |
| Sets still on this phone: notice and “Check what saved” sheet | A Training tab, when this phone still holds sets or changes for a finished workout > Check what saved; Active workout, when the server refused a set or a change > Check what saved | [features/training/keptSets.tsx](../src/features/training/keptSets.tsx) | Shipped |

## [Plans and plan edit](plans.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Plans list | Tab Plan; Today > Create a plan; Settings > Plans | [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx) | Shipped |
| Plan edit and create | Plans > Create a plan, Edit plan or a plan row | [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx) | Shipped |
| Movement picker sheet | Plan edit > Add a movement; Opens by itself on a new plan | [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx) | Shipped |
| Unsaved plan changes sheet | Plan edit > Back with unsaved changes | [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx) | Shipped |
| Movement sheet | Movement picker > a movement; Plan edit > a movement row | [features/plans/PlansScreens.tsx](../src/features/plans/PlansScreens.tsx) | Shipped |
| Check your training details | Today > New plan from your details | [features/training/context-review/ContextReviewScreen.tsx](../src/features/training/context-review/ContextReviewScreen.tsx) | Switch: `EXPO_PUBLIC_FORM_NEW_PLAN=1`; the server also needs `FORM_STARTER_FIRST_PLAN=true` |
| Your plan is saved | Check your training details > Make my plan | [features/training/context-review/ContextReviewScreen.tsx](../src/features/training/context-review/ContextReviewScreen.tsx) | Switch: `EXPO_PUBLIC_FORM_NEW_PLAN=1`; the server also needs `FORM_STARTER_FIRST_PLAN=true` |

## [Cues](cues.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Cue editor | Cues list > a movement; Advanced workout > Cue settings; Active workout > Choose your cue | [features/cues/CuesScreen.tsx](../src/features/cues/CuesScreen.tsx) | Shipped |
| Unsaved cue changes sheet | Cues editor > Back with unsaved changes | [features/cues/CuesScreen.tsx](../src/features/cues/CuesScreen.tsx) | Shipped |

## [Progress, history and session detail](progress.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Progress (stats) | Tab Progress | [features/training/screens.tsx](../src/features/training/screens.tsx) | Shipped |
| Trends and records | Progress > Trends and records | [features/progress/TrendsScreen.tsx](../src/features/progress/TrendsScreen.tsx) | Shipped |
| History | Progress > See all workouts; Today > Recent workouts > See all workouts in a saved layout | [features/training/screens.tsx](../src/features/training/screens.tsx) | Shipped |
| Session detail (read-only) | History > a workout; Progress > a recent workout; Today > a recent workout in a saved layout; After finishing a workout; Trends > a record | [features/training/screens.tsx](../src/features/training/screens.tsx) | Shipped |

## [Form Check (movement review)](form-check.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Check form: setup | Workout or session detail > Check form; Progress > Movement capabilities > start a check | [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx) | Shipped |
| Check form: mark the plate | Setup > choose a video | [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx) | Shipped |
| Check form: analyzing | Mark the plate > analyze | [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx) | Shipped |
| Check form: live camera | Setup > live check | [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx) | Shipped |
| Check form: review | After analyzing, a live set or the sample set | [features/movement/MovementReviewView.tsx](../src/features/movement/MovementReviewView.tsx) | Shipped |
| Saved form check | A saved-check badge on a workout or session movement; Progress > Movement capabilities > a recent check | [features/movement/MovementCaptureFlow.tsx](../src/features/movement/MovementCaptureFlow.tsx) | Shipped |
| Delete saved check confirmation | Saved form check > Delete; Check form: review > Delete, once saved | [features/movement/MovementReviewView.tsx](../src/features/movement/MovementReviewView.tsx) | Shipped |

## [Body assessment and Body Scan](body.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Body assessment: overview | Today > Body assessment; Settings > Body assessment | [body/BodyFlow.tsx](../src/body/BodyFlow.tsx) | Shipped |
| Body assessment: what it is for | Overview > Continue | [body/BodyFlow.tsx](../src/body/BodyFlow.tsx) | Shipped |
| Body assessment: photo setup checklist | Purpose > Continue | [body/BodyFlow.tsx](../src/body/BodyFlow.tsx) | Shipped |
| Body assessment: enter a measurement | Photo setup > enter measurements | [body/BodyFlow.tsx](../src/body/BodyFlow.tsx) | Shipped |
| Body assessment: results | Enter a measurement > see results | [body/BodyFlow.tsx](../src/body/BodyFlow.tsx) | Shipped |
| Body assessment: what it can’t do | Overview > limits link | [body/BodyFlow.tsx](../src/body/BodyFlow.tsx) | Shipped |
| Body data choices (read-only) | Settings > Privacy & data > About these choices | [body/BodyFlow.tsx](../src/body/BodyFlow.tsx) | Shipped |
| Body Scan: consent | Body assessment overview > Body Scan; Today > Before your first workout > Start Body Scan | [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only) |
| Body Scan: camera permission | Consent > Continue, when camera access is not yet granted | [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only) |
| Body Scan: working and releasing photos | Shown between steps | [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only) |
| Body Scan: live camera and spoken steps | After consent and permission; Check your photo > Retake photo | [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only) |
| Body Scan: check the photo | After the last photo | [body/GuidedPhoto.tsx](../src/body/GuidedPhoto.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only) |
| Body Scan: result | Check your photo > Use these photos | [body/ScanResult.tsx](../src/body/ScanResult.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only) |
| Body Scan: could not measure | Check your photo > Use these photos, when it cannot measure them | [body/ScanResult.tsx](../src/body/ScanResult.tsx) | Switch: build switch `EXPO_PUBLIC_FORM_GUIDED_PHOTOS=1` (iPhone only) |

## [Settings, account and form access](settings-account.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Settings | Today > the account button, top of screen; Configured profile tab | [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx) | Shipped |
| Session confirmation sheet | Settings > Sign out, Sign out of other devices or Sign out everywhere | [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx) | Shipped |
| Workout reminders sheet | Settings > Workout reminders (turning them on); Settings > Days and time | [settings/ReminderSheet.tsx](../src/settings/ReminderSheet.tsx) | Shipped |
| Privacy & data page | Settings > Privacy & data | [settings/SettingsScreen.tsx](../src/settings/SettingsScreen.tsx) | Shipped |
| Account | Nothing: the Settings rows that used to open it now open their own sheets | [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx) | Nobody can reach it |
| Form access | Settings > Form access; Settings > Redeem a code when Membership is available | [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx) | Shipped |
| Delete account and deletion status | Settings > Delete account; Settings > Privacy & data > Delete account; Signed-out deletion status, once a request is opened | [account-lifecycle/AccountLifecycleScreen.tsx](../src/account-lifecycle/AccountLifecycleScreen.tsx) | Switch: the server offers account deletion (`FORM_ACCOUNT_DELETION`); not a build switch |
| Signed-out deletion status | Sign-in screen > Check an account deletion request | [account-lifecycle/SignedOutRecovery.tsx](../src/account-lifecycle/SignedOutRecovery.tsx) | Switch: the server offers account deletion (`FORM_ACCOUNT_DELETION`); not a build switch |
| Export your data | Settings > Privacy & data > Export your data; Delete account > Continue > Export your data first; Delete account > Check deletion status > Export your data first (unconfirmed request) | [account-lifecycle/AccountExportScreen.tsx](../src/account-lifecycle/AccountExportScreen.tsx) | Switch: a server created with `publicStagedLifecycleEnabled`, on iPhone, for a password account. No setting of the packaged `services/api` command turns it on |
| Name sheet | Settings > Name | [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx) | Shipped |
| Age sheet | Settings > Age | [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx) | Shipped |
| Experience sheet | Settings > Experience | [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx) | Shipped |
| Goals sheet | Settings > Goals | [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx) | Shipped |
| Your week | Settings > Training > Your week | [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx) | Shipped |
| Reschedule a session | Your week > a session today or later | [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx) | Shipped |
| Add a session | Your week > Add a session | [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx) | Shipped |
| Move sessions in a date range | Your week > Move sessions in a date range | [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx) | Shipped |
| Weekly schedule | Your week > Weekly schedule | [features/schedule/YourWeekScreen.tsx](../src/features/schedule/YourWeekScreen.tsx) | Shipped |
| Schedule sheet | Settings > How often and how long | [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx) | Shipped |
| Equipment sheet | Settings > Equipment | [settings/DetailSheets.tsx](../src/settings/DetailSheets.tsx) | Shipped |
| Coach style sheet | Settings > Coach style | [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx) | Shipped |
| Body details sheet | Settings > Body details | [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx) | Shipped |
| Injuries sheet | Settings > Work around | [features/account/AccountScreens.tsx](../src/features/account/AccountScreens.tsx) | Shipped |
| Email and password | Settings > Sign-in & security > Email and password | [features/credentials/account-security/AccountSecurityScreen.tsx](../src/features/credentials/account-security/AccountSecurityScreen.tsx) | Shipped |
| Change password | Email and password > Change password | [features/credentials/change-password/ChangePasswordScreen.tsx](../src/features/credentials/change-password/ChangePasswordScreen.tsx) | Shipped |
| Password changed | Change password, after it succeeds | [features/credentials/change-password/ChangePasswordScreen.tsx](../src/features/credentials/change-password/ChangePasswordScreen.tsx) | Shipped |
| Password change unconfirmed | Change password, when the answer is lost | [features/credentials/change-password/ChangePasswordScreen.tsx](../src/features/credentials/change-password/ChangePasswordScreen.tsx) | Shipped |
| Change email | Email and password > Change email | [features/credentials/change-email/ChangeEmailScreen.tsx](../src/features/credentials/change-email/ChangeEmailScreen.tsx) | Switch: server offers email change |
| Change email: enter the code | Change email > Email me a code | [features/credentials/change-email/ChangeEmailScreen.tsx](../src/features/credentials/change-email/ChangeEmailScreen.tsx) | Switch: server offers email change |
| Email changed | Enter the code, after it succeeds | [features/credentials/change-email/ChangeEmailScreen.tsx](../src/features/credentials/change-email/ChangeEmailScreen.tsx) | Switch: server offers email change |
| Email change unconfirmed | Enter the code, when the answer is lost | [features/credentials/change-email/ChangeEmailScreen.tsx](../src/features/credentials/change-email/ChangeEmailScreen.tsx) | Switch: server offers email change |

## [Articles](library.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Articles | Today > Articles | [features/library/LibraryScreens.tsx](../src/features/library/LibraryScreens.tsx) | Shipped |
| Article | Articles > an article | [features/library/LibraryScreens.tsx](../src/features/library/LibraryScreens.tsx) | Shipped |
| This article is no longer available | Articles > an article withdrawn since the list was read | [features/library/LibraryScreens.tsx](../src/features/library/LibraryScreens.tsx) | Shipped |
| Source | Article > a citation number | [features/library/LibraryScreens.tsx](../src/features/library/LibraryScreens.tsx) | Shipped |

## [Activity, community, feature board and other code](activity-community-board.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Activity (one day) | Today > Activity | [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx) | Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on |
| Your time zone | Activity > Set up Activity | [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx) | Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on |
| Log or edit activity | Activity > Log activity; Activity details > Edit; Log by voice > Continue; Check and save > Edit | [activity/presentation/ActivityEditor.tsx](../src/activity/presentation/ActivityEditor.tsx) | Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on |
| Check and save | Log or edit activity > Review | [activity/presentation/ActivityReview.tsx](../src/activity/presentation/ActivityReview.tsx) | Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on |
| Activity details | Activity > a logged entry; After saving or removing | [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx) | Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on |
| Remove this activity? | Activity details > Remove | [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx) | Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on |
| Log by voice | Activity > Log by voice | [activity/presentation/ActivityScreens.tsx](../src/activity/presentation/ActivityScreens.tsx) | Switch: `EXPO_PUBLIC_FORM_ACTIVITY=1`, and a server with activity on |

## [Membership](membership.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Membership screen | Before setup if plans require Plus, otherwise after setup or sign-in for an approved account that has not skipped payment; Settings > Form access; Form access > See membership options | [membership/MembershipView.tsx](../src/membership/MembershipView.tsx) | Switch: iPhone with server preview approval or a complete sandbox configuration in `EXPO_PUBLIC_FORM_MEMBERSHIP` |

## [Apple Health](wearables-health.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Apple Health | Settings > Apple Health | [health/HealthScreen.tsx](../src/health/HealthScreen.tsx) | Switch: `EXPO_PUBLIC_FORM_APPLE_HEALTH=1`; connecting also needs the HealthKit module in the build and `/v1/health/*` on the server, which a release build and the packaged server leave out |
| Disconnect Apple Health sheet | Apple Health > Disconnect | [health/HealthScreen.tsx](../src/health/HealthScreen.tsx) | Switch: `EXPO_PUBLIC_FORM_APPLE_HEALTH=1`; connecting also needs the HealthKit module in the build and `/v1/health/*` on the server, which a release build and the packaged server leave out |

## [Gallery, design previews and variants A, B and C](gallery.md)

| Screen | How you get there | Drawn by | Reachable |
| --- | --- | --- | --- |
| Gallery hub | Web `/?gallery=1` | [GalleryShell.tsx](../src/GalleryShell.tsx) | Web design gallery only |
| Gallery page index | Web `?gallery=1&page=<unknown id>` | [gallery/registry.tsx](../src/gallery/registry.tsx) | Web design gallery only |
| Foundation gallery page | Web `?gallery=1&page=foundation` | [features/shared/FoundationGallery.tsx](../src/features/shared/FoundationGallery.tsx) | Web design gallery only |
| Starting check gallery page | Web `?gallery=1&page=baseline` | [features/baseline/BaselineGallery.tsx](../src/features/baseline/BaselineGallery.tsx) | Web design gallery only |
| Paper figure gallery page | Web `?gallery=1&page=figure` | [features/shared/figure/FigureGallery.tsx](../src/features/shared/figure/FigureGallery.tsx) | Web design gallery only |
| Starred cues gallery page | Web `?gallery=1&page=cues` | [features/cues/CuesGallery.tsx](../src/features/cues/CuesGallery.tsx) | Web design gallery only |
| Trends gallery page | Web `?gallery=1&page=trends` | [features/progress/TrendsGallery.tsx](../src/features/progress/TrendsGallery.tsx) | Web design gallery only |
| Your week gallery page | Web `?gallery=1&page=your-week` | [features/schedule/YourWeekGallery.tsx](../src/features/schedule/YourWeekGallery.tsx) | Web design gallery only |
| Variant A screens and states | Web `?gallery=1&direction=a&screen=<id>&state=<id>` | [variants/a/index.tsx](../src/variants/a/index.tsx) | Web design gallery only |
| Variant A workout resting state (rest timer UI) | Web `?gallery=1&direction=a&screen=workout&state=resting` | [variants/a/screens.tsx](../src/variants/a/screens.tsx) | Web design gallery only |
| Variant A showcase (design system) | Web `?gallery=1&direction=a&showcase=1` | [variants/a/showcase.tsx](../src/variants/a/showcase.tsx) | Web design gallery only |
| Variant B (Club Circuit) screens, presets and showcase | Web `?gallery=1&direction=b&screen=<id>&state=<preset>` | [variants/b/index.tsx](../src/variants/b/index.tsx) | Web design gallery only |
| Variant C (Margin) screens, fixtures and showcase | Web `?gallery=1&direction=c&screen=<id>&state=<fixture>` | [variants/c/index.tsx](../src/variants/c/index.tsx) | Web design gallery only |
