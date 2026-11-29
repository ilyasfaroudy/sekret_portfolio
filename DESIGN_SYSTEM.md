# SEKRET® / Design system 2.0

## Color
Black #030303; graphite #0B0B0D; dark #171719; white #F2F2F2; muted #929292; accent #741522. Warm white #F3F0EA only in Contact. Project images retain their original colors. Burgundy is a surface or large accent, never small text on black.
## Typography
Helvetica Neue / Helvetica / Arial neutral grotesk. IBM Plex Mono for metadata and labels only. Times New Roman italic for brief emotional accents. Display XL 144px; display 104px; H1 72px; H2 80px; project 32px; body 18px; meta/UI 13px; caption 12px. Fluid sizes use clamp and preserve mobile legibility.
## Grid
12 columns, 1680px maximum, 24px gaps; responsive outer gutter 20–64px. Editorial work spans 8/4 columns with deliberate vertical offsets. Mobile becomes a single column. Lines divide functional lists only.
## Spacing
4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 160px. Section spacing 96–160px. Component padding uses this scale.
## Borders
1px low contrast separators; square corners. No cards or pills. Monitor bevels are physical geometry.
## Components
Logo header, text navigation, one brief CTA; editorial image link and metadata; archive row with preview; expertise row; horizontal native-scroll lab; short about; one original request form. Case pages inherit tokens and global type without replacing their content.
## Image treatment
Original images, no global tint. Cover crop only where appropriate; contain for complete posters. Hover scale 1.02. Screen textures capped at 1024px, converted from existing images.
## Motion
UI 240ms ease-out; reveals 450ms cubic-bezier(.16,1,.3,1); cinematic camera 1500ms. Intro 1600ms. No scroll hijacking. Camera uses real 3D position, quaternion interpolation and screen normal for fly-through.
## Hover
Text and arrow move 3px; image scales 1.02. Raycasting brightens selected screen and shows its project title. Never use an underline animation or glow border.
## Responsive
Desktop eight screens, three depth planes and physical peripherals. Tablet adjusted camera. Mobile four screens in a separate arrangement. Native touch scrolling and direct taps. Fallback image plus ordinary project links when WebGL unavailable or data saving enabled.
## Accessibility
Semantic links; accessible duplicate links for all canvas destinations; visible 2px focus; labeled original form with inline errors; no hidden cursor. Reduced motion skips intro, parallax and fly-through; motion toggle also available. Pause rendering outside viewport and on hidden tabs. Escape cancels camera travel.
