---
name: Lumina Scan
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#434655'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#737686'
  outline-variant: '#c3c6d7'
  surface-tint: '#0053db'
  primary: '#004ac6'
  on-primary: '#ffffff'
  primary-container: '#2563eb'
  on-primary-container: '#eeefff'
  inverse-primary: '#b4c5ff'
  secondary: '#0058be'
  on-secondary: '#ffffff'
  secondary-container: '#2170e4'
  on-secondary-container: '#fefcff'
  tertiary: '#00569c'
  on-tertiary: '#ffffff'
  tertiary-container: '#196fc0'
  on-tertiary-container: '#ebf1ff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#d8e2ff'
  secondary-fixed-dim: '#adc6ff'
  on-secondary-fixed: '#001a42'
  on-secondary-fixed-variant: '#004395'
  tertiary-fixed: '#d4e3ff'
  tertiary-fixed-dim: '#a4c9ff'
  on-tertiary-fixed: '#001c39'
  on-tertiary-fixed-variant: '#004883'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 57px
    fontWeight: '700'
    lineHeight: 64px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: '0'
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
  title-lg:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: '500'
    lineHeight: 28px
  title-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 24px
    letterSpacing: 0.15px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: 0.5px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0.25px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.5px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  margin-mobile: 16px
  margin-tablet: 24px
  gutter: 16px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 24px
---

## Brand & Style

The design system is engineered for a premium utility experience, moving beyond the utilitarian nature of standard scanners to create a sophisticated, high-fidelity tool. It targets professional users and tech enthusiasts who value precision, speed, and aesthetic harmony. 

The style is a refined evolution of **Material Design 3 (Material You)**, blending its systematic logic with **Minimalism** and **Glassmorphism**. The interface prioritizes clarity through generous whitespace and a disciplined color application. Subtle frosted-glass effects are used on elevated surfaces (like bottom sheets and floating action buttons) to create depth without visual clutter. The emotional response is one of reliability, intelligence, and modern efficiency.

## Colors

The palette utilizes a core blue spectrum to convey trust and technical precision. 

- **Primary & Secondary:** Used for high-emphasis actions, active states, and brand-defining moments like the scan viewfinder.
- **Surface Strategy:** In Light Mode, surfaces use high-luminance slates (#F8FAFC) to maintain a crisp, airy feel. In Dark Mode, a deep navy-charcoal (#0F172A) is used instead of pure black to preserve shadow definition and reduce eye strain.
- **Gradients:** Use linear gradients (45-degree angle) transitioning from Primary to Tertiary for primary buttons and progress indicators to add a premium, "living" feel to the interface.
- **Semantic Colors:** Success, Warning, and Error colors are calibrated for high legibility against both light and dark backgrounds, following WCAG AA standards.

## Typography

This design system utilizes **Inter** for its exceptional legibility on mobile displays and its neutral, systematic character. 

- **Scale:** Headlines use a tighter letter-spacing and heavier weights to anchor the page. Body text maintains standard tracking for optimal readability in data-heavy QR results.
- **Hierarchy:** Display and Headline roles are reserved for the "Create" and "History" dashboards. Title roles are used for list headers and modal titles.
- **Mobile Adaptation:** On screens smaller than 600px, the `headline-lg` scales down to 28px to prevent awkward text wrapping, particularly in the "Scanner" interface overlays.

## Layout & Spacing

The layout follows a **Fluid 8-pt Grid System**, ensuring consistent alignment and rhythmic vertical flow.

- **Grid:** A 4-column grid for mobile and an 8-column grid for tablet. Content always sits within a 16px (mobile) or 24px (tablet) safe margin.
- **Viewfinder Center:** The scanning interface is strictly centered. Supporting actions (Flash, Gallery Import) are positioned 32px from the bottom to remain within the "thumb-zone."
- **Stacking:** Use `stack-md` (16px) for most component grouping. `stack-lg` (24px) is reserved for separating distinct logical sections, such as "Recent Scans" from "Frequent Actions."

## Elevation & Depth

Hierarchy is established through **Tonal Layering** and **Ambient Shadows**, specifically tuned for a premium feel.

- **Level 0 (Base):** Background color.
- **Level 1 (Cards):** 1px subtle stroke (Primary 10% opacity) + a very soft, diffused shadow (0px 4px 20px, 5% opacity).
- **Level 2 (Modals/Sheets):** Glassmorphism effect. Use a backdrop-blur of 20px with a 70% opacity surface color.
- **Floating Action Button (FAB):** High elevation. Uses the Primary-to-Tertiary gradient and a 12% opacity shadow tinted with the Primary color hex to create a "glowing" effect.

## Shapes

The shape language is overtly rounded to align with modern hardware aesthetics and the Material 3 "Organic" philosophy.

- **Standard Elements:** Buttons and Input fields use a 16px (`rounded-lg`) radius.
- **Containers:** Large cards and Bottom Sheets use a 24px (`rounded-xl`) radius to create a soft, approachable frame for content.
- **QR Viewfinder:** The corners of the scanner bracket should be rounded to 24px, mirroring the container language.
- **Icons:** Use **Material Symbols Rounded** exclusively to maintain the soft-geometry consistency across the UI.

## Components

### Buttons
- **Primary:** Gradient fill, 16px radius, white text, 56px height for main mobile actions.
- **Secondary:** Tonal fill (Primary at 10% opacity) with Primary colored text.
- **Icon Buttons:** Circular or slightly rounded (12px) with a subtle blur background when overlaying the camera feed.

### QR Viewfinder
- A centered 250dp square with 24px corner brackets. 
- Include a "Laser Line" animation: A thin, Primary-colored horizontal line with a soft glow that oscillates vertically.

### Cards
- White/Deep Navy background. 16px padding.
- Include a 48px leading icon container with a 12px radius for "Result Type" (e.g., URL, WiFi, VCard).

### Input Fields (Generator)
- Filled style with a 16px top-radius and a bottom-border active indicator (Material 3 style), or fully outlined with a 12px radius for a more "Modern" look.

### Chips
- Used for QR Categories (e.g., "Work," "Personal," "Social"). 8px radius, height 32px. Use Primary-10% for the background and Primary-Dark for the text.

### Bottom Sheets
- Used for scan results. Must feature a "Drag Handle" at the top. Background must use the glassmorphic blur to allow the camera feed to peek through slightly behind the result.