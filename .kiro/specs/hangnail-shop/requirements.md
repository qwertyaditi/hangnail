# Requirements Document

## Introduction

Hangnail is a spooky single-page shop for press-on nail sets, built for the Kiroween Costume Contest. Products are shown on pale grey, wrist-stitched hands hanging from a butcher's meat rail. Users select a hand, inspect and customise it in 3D, swap sets through a finger-walk transition, and add sets to a cart. Layered ambient music reacts to every movement, and Kiro's ghost randomly jumps out (sometimes carrying a discount). Every spooky element must serve a shopping function. Payments are a demo only.

## Requirements

### Requirement 1: Splash and audio unlock

**User Story:** As a visitor, I want a dramatic entry screen, so that the mood is set and sound can start legally.

#### Acceptance Criteria
1. WHEN the app first loads THE SYSTEM SHALL show a splash screen with the Hangnail title, a flickering bulb and an "Enter if you dare" button.
2. WHILE assets are loading THE SYSTEM SHALL show a hand drumming its fingers with a progress indicator.
3. WHEN the user clicks "Enter" THE SYSTEM SHALL start the audio context, fade in the ambient music over 2 s and transition the camera into the Rail view.
4. IF the user has enabled reduced motion THEN THE SYSTEM SHALL crossfade to the Rail view instead of moving the camera.

### Requirement 2: The Rail (browse)

**User Story:** As a shopper, I want to browse nail sets on hands hanging from a meat rail, so that browsing feels memorable.

#### Acceptance Criteria
1. WHEN the Rail view is shown THE SYSTEM SHALL display at least 8 hands hanging fingers-down from hooks on a horizontal steel rail running left-to-right across the screen, each wearing a different nail set.
1a. THE SYSTEM SHALL hang every hand **sideways (in profile)**, like carcasses on a butcher's rail, angled ~15° toward the camera (thumb-side facing the viewer) so the nail tips still catch the light and the set is readable.
2. THE SYSTEM SHALL animate every hand with a subtle, damped idle sway, with phase offsets so they never move in unison.
3. WHEN the user scrolls or drags the rail THE SYSTEM SHALL move the hands along it like a conveyor and make them swing in response to the speed, settling after the rail stops.
4. WHEN the user hovers on a hand THE SYSTEM SHALL make that hand twitch, half-turn on its hook (~45°) toward the camera so the nails are visible, curl its fingers slightly, brighten its rim light and play a quiet creak; WHEN the hover ends THE SYSTEM SHALL let it swing back to profile.
5. THE SYSTEM SHALL show a paper butcher's tag tied to each wrist with the set name, nail shape and price.
6. WHEN the user hovers on or focuses a tag THE SYSTEM SHALL flip it to show finish, length and the number of nails in the set.
7. WHEN the user applies a filter (shape, colour family, finish, price range) THE SYSTEM SHALL slide non-matching hands off the rail on their hooks with a chain-clank sound and slide matching hands together.
8. IF no hands match the filters THEN THE SYSTEM SHALL show an empty hook swinging and a "Nothing hangs here… yet" message with a clear-filters button.

### Requirement 3: Select and reach

**User Story:** As a shopper, I want the hand I choose to reach out to me, so that selecting feels alive.

#### Acceptance Criteria
1. WHEN the user clicks a hand (or presses Enter on its focus button) THE SYSTEM SHALL play the select sequence: the hand slowly turns on its hook from profile to face the camera, fingers curl (anticipation), the hand unhooks, and it reaches toward the camera with an overshoot and settle.
2. WHILE the select sequence plays THE SYSTEM SHALL dim and defocus the rest of the rail.
3. WHEN the reach finishes THE SYSTEM SHALL be in the Slab view with that hand centred and palm-down.
4. THE SYSTEM SHALL complete the select sequence in ≤ 1.6 s the first time and ≤ 0.8 s on later selections, and allow the user to skip it with a click.

### Requirement 4: The Slab (inspect)

**User Story:** As a shopper, I want to rotate and zoom the hand, so that I can inspect the nails closely.

#### Acceptance Criteria
1. WHEN in the Slab view THE SYSTEM SHALL let the user drag to rotate the hand with damped inertia, and scroll or pinch to zoom within limits.
2. THE SYSTEM SHALL clamp rotation so the hand never clips through the camera or the slab.
3. WHEN the user double-clicks THE SYSTEM SHALL smoothly reset to the default view.
4. WHEN the user clicks a single nail THE SYSTEM SHALL make that finger wiggle forward and zoom the camera to it.
5. WHEN the user lingers on the price for more than 2 s THE SYSTEM SHALL make the hand slowly point at the price.
6. WHEN the user presses "Back to the rail" THE SYSTEM SHALL play the reach sequence in reverse and rehang the hand.

### Requirement 5: Customise

**User Story:** As a shopper, I want to customise the set and preview it on my skin tone, so that I know what I'm buying.

#### Acceptance Criteria
1. WHEN the user picks a skin tone THE SYSTEM SHALL flush colour into the hand from the wrist stitches up to the fingertips over ~1 s ("bring it to life").
2. THE SYSTEM SHALL offer at least 6 skin tones plus the default grey.
3. WHEN the user changes nail shape (square, round, almond, coffin, stiletto) THE SYSTEM SHALL morph the nail tips between shapes smoothly.
4. WHEN the user moves the length slider THE SYSTEM SHALL grow or retract the nails in real time with a faint creaking sound.
5. WHEN the user selects a nail and a colour from the current set's palette THE SYSTEM SHALL recolour only that nail (accent nail).
6. THE SYSTEM SHALL update the displayed price if a customisation changes it.

### Requirement 6: Swap set (finger-walk transition)

**User Story:** As a shopper, I want changing sets to feel like a performance, so that browsing in the Slab is delightful.

#### Acceptance Criteria
1. WHEN the user chooses a different full set from the Slab THE SYSTEM SHALL play: the hand drops to the slab, walks toward the camera on its fingers, reaches out, and reveals the new set.
2. THE SYSTEM SHALL swap nail materials at the moment the hand is out of view or at the peak of the reach, so the change is never seen as a pop.
3. THE SYSTEM SHALL play the full walk the first time (≤ 1.6 s) and a shortened version on later swaps (≤ 0.8 s).
4. WHEN the user clicks during the transition THE SYSTEM SHALL skip to the end state.
5. THE SYSTEM SHALL preload the next set's textures before the reveal so the transition never stalls.
6. IF reduced motion is on THEN THE SYSTEM SHALL crossfade between sets instead.

### Requirement 7: Reactive music and sound

**User Story:** As a visitor, I want spooky music that follows what the hands do, so that the experience feels cinematic.

#### Acceptance Criteria
1. THE SYSTEM SHALL play a looping ambient bed made of layers (low drone, detuned music box, breathing/heartbeat pulse, high whisper pad).
2. WHEN the view changes (Splash → Rail → Slab → Checkout) THE SYSTEM SHALL crossfade the layer mix over 1–2 s instead of cutting tracks.
3. WHEN a hand is reaching or walking THE SYSTEM SHALL raise the heartbeat layer and filter cutoff, and return them when it settles.
4. THE SYSTEM SHALL play matching one-shot sounds for: hook creak (hover/sway), chain clank (filter), knuckle crackle (curl/walk steps, synced to each finger step), whoosh (reach), nail tap (idle), paper rustle and twine (add to cart), wax stamp (checkout).
5. THE SYSTEM SHALL randomly vary pitch (±5%) and volume of repeated one-shots so they never sound robotic.
6. THE SYSTEM SHALL show a persistent sound toggle and volume control, and remember the choice in local storage.
7. THE SYSTEM SHALL not play any audio before the user's first click.

### Requirement 8: Kiro ghost jumpscares

**User Story:** As a visitor, I want occasional playful jumpscares from Kiro's ghost, so that the shop feels haunted and surprising.

#### Acceptance Criteria
1. THE SYSTEM SHALL trigger a random ghost scare no sooner than 45 s after entering and then with a random cooldown of 60–150 s.
2. THE SYSTEM SHALL support at least 4 scare variants: (a) ghost rushes at the camera with a "BOO!" and a brief screen shake; (b) ghost peeks out from behind a hanging hand then vanishes when looked at (hovered); (c) ghost appears in the glossy reflection of the slab; (d) ghost pops out of the cart bag.
3. WHEN a scare fires THE SYSTEM SHALL play a stinger sound, duck the music by ~8 dB, add brief chromatic aberration and flicker the bulb, then restore within 1.5 s.
4. THE SYSTEM SHALL never fire a scare while the user is dragging/rotating, during a transition, in the checkout form, or within 10 s of the user's last click.
5. THE SYSTEM SHALL fire at most 5 scares per session.
6. WHEN a scare fires THE SYSTEM SHALL, with ~30% probability, have the ghost drop a clickable discount tag ("BOO10 – 10% off"); WHEN the user clicks it THE SYSTEM SHALL apply the discount to the cart.
7. THE SYSTEM SHALL offer a Scares setting: On / Gentle (peek variants only, no shake, quieter stinger) / Off. IF reduced motion is on THEN THE SYSTEM SHALL default to Gentle.
8. THE SYSTEM SHALL let the user click a hidden ghost easter egg once per session to trigger a scare on demand.

### Requirement 9: Ambient life and idle behaviour

**User Story:** As a visitor, I want the scene to feel alive even when I'm not doing anything.

#### Acceptance Criteria
1. THE SYSTEM SHALL swing the bulb slowly, with its light and shadows moving accordingly.
2. WHEN the cursor approaches the bulb THE SYSTEM SHALL increase its flicker.
3. WHEN the user is idle for 10 s in the Slab view THE SYSTEM SHALL make the hand tap its nails on the "glass" of the screen (with sound) as a nudge.
4. THE SYSTEM SHALL show floating dust particles in the bulb's light cone.

### Requirement 10: Cart, wishlist, checkout

**User Story:** As a shopper, I want to save and buy sets with spooky but clear feedback.

#### Acceptance Criteria
1. WHEN the user clicks "Add to cart" THE SYSTEM SHALL give a thumbs-up gesture, wrap the hand in butcher paper and twine, and drop the parcel into a bag icon that visibly fills.
2. WHEN the user saves to wishlist THE SYSTEM SHALL tie a toe tag on the hand and add it to the morgue-drawer wishlist.
3. WHEN the user opens the wishlist THE SYSTEM SHALL slide out a metal morgue drawer listing saved sets with toe tags.
4. WHEN the user opens the cart THE SYSTEM SHALL list parcels with name, options, price, quantity controls, discount and total.
5. WHEN the user completes the demo checkout THE SYSTEM SHALL stamp a wax seal over the order summary and show a clear "Demo order – no payment taken" message.
6. THE SYSTEM SHALL persist the cart and wishlist in local storage.

### Requirement 11: Compare (stretch)

**User Story:** As a shopper, I want to compare two sets side by side.

#### Acceptance Criteria
1. WHEN the user picks "Compare" with two sets THE SYSTEM SHALL lay both hands palm-down on the slab side by side with their tags, and rotate them together when the user drags.

### Requirement 12: Error and empty states

#### Acceptance Criteria
1. WHEN the user hits an unknown route THE SYSTEM SHALL show a 404 where a hand crawls off-screen, with a link back to the rail.
2. WHEN the cart is empty THE SYSTEM SHALL show an empty bag with a single hand crawling out and a "Browse the rail" button.
3. IF WebGL is unavailable THEN THE SYSTEM SHALL show a 2D fallback grid of product images with the same tags and cart.

### Requirement 13: Performance and accessibility

#### Acceptance Criteria
1. THE SYSTEM SHALL sustain ~60 fps on a mid-range laptop in the Rail view.
2. THE SYSTEM SHALL load the first interactive view in under 4 s on a typical broadband connection.
3. THE SYSTEM SHALL honour `prefers-reduced-motion` and provide an in-app Reduce motion toggle.
4. THE SYSTEM SHALL make every 3D interaction reachable by keyboard via mirrored HTML controls with visible focus.
5. THE SYSTEM SHALL keep text contrast at or above 4.5:1.

### Requirement 14: Hackathon submission

#### Acceptance Criteria
1. THE SYSTEM SHALL be in a public repo with an OSI-approved licence (MIT) and the `.kiro` directory committed.
2. THE SYSTEM SHALL include `CREDITS.md` listing every third-party asset and its licence.
3. THE SYSTEM SHALL be deployed to a public URL.
4. THE SYSTEM SHALL include a README explaining the app, how Kiro specs/steering/hooks were used, and how to run it.
