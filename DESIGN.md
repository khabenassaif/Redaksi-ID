---
name: Redaksi-ID
description: An Indonesian WordPress privacy demo built around a shield, layered ID cards and readable replacement tokens.
colors:
  ink: "#101d36"
  blue: "#1856ee"
  muted: "#495b74"
  rule: "#dbe3f0"
  wash: "#f5f8fe"
  paper: "#ffffff"
  token: "#124acb"
  token-wash: "#e6efff"
typography:
  display: {fontFamily: "Jakarta, Arial, sans-serif", fontSize: "clamp(3rem,4.79vw,4.28rem)", fontWeight: 800, lineHeight: 1.115, letterSpacing: "-.04em"}
  headline: {fontFamily: "Jakarta, Arial, sans-serif", fontSize: "clamp(2rem,3.1vw,2.8rem)", fontWeight: 800, lineHeight: 1.2, letterSpacing: "-.04em"}
  title: {fontFamily: "Jakarta, Arial, sans-serif", fontSize: "1.19rem", fontWeight: 700, lineHeight: 1.5, letterSpacing: "-.025em"}
  body: {fontFamily: "Jakarta, Arial, sans-serif", fontSize: "1.03rem", fontWeight: 400, lineHeight: 1.7}
  message: {fontFamily: "Jakarta, Arial, sans-serif", fontSize: "1.06rem", fontWeight: 500, lineHeight: 1.9}
  action: {fontFamily: "Jakarta, Arial, sans-serif", fontSize: "1rem", fontWeight: 700, letterSpacing: "-.015em"}
  label: {fontFamily: "Jakarta, Arial, sans-serif", fontSize: ".88rem", fontWeight: 500}
  token: {fontFamily: "ui-monospace, monospace", fontSize: ".94em", fontWeight: 600, lineHeight: 1.6}
rounded: {inline: "5px", sample: "8px", download: "10px", action: "11px", demo: "20px", chip: ".8em"}
spacing: {icon: "10px", actions: "14px", toolbar: "16px 24px", pane: "27px 32px", pane-mobile: "20px", section: "92px", section-mobile: "54px"}
components:
  button-primary: {backgroundColor: "{colors.blue}", textColor: "{colors.paper}", typography: "{typography.action}", rounded: "{rounded.action}", padding: "0 24px"}
  button-primary-hover: {backgroundColor: "#1145d1"}
  button-guide: {backgroundColor: "{colors.paper}", textColor: "{colors.ink}", typography: "{typography.action}", rounded: "{rounded.action}", padding: "0 24px"}
  button-download: {backgroundColor: "{colors.ink}", textColor: "{colors.paper}", rounded: "{rounded.download}", padding: "0 18px"}
  navigation: {textColor: "#394a63"}
  chip: {textColor: "#1547c0", backgroundColor: "#fffffffa", rounded: "{rounded.chip}", padding: ".85em .95em"}
  demo: {backgroundColor: "{colors.paper}", rounded: "{rounded.demo}"}
  sample: {textColor: "{colors.muted}", rounded: "{rounded.sample}", padding: "10px 15px"}
  sample-selected: {textColor: "#174bcf", backgroundColor: "#e9f0ff"}
  input: {typography: "{typography.message}", textColor: "{colors.ink}", width: "100%"}
  mark: {textColor: "{colors.token}", backgroundColor: "{colors.token-wash}", typography: "{typography.token}", rounded: "{rounded.inline}", padding: ".15em .3em"}
  question: {textColor: "{colors.ink}", padding: "20px 0"}
---

# Design System: Redaksi-ID

## Overview

**Creative North Star: "The Shielded ID Card"**

A white shield sits above a stack of blue and white identity cards. Three labels show how personal details become short, readable tokens. The same tokens appear in the working example below.

Plain Indonesian instructions keep the comparison easy to follow. Visitors can edit a fictional message, see the masked version immediately and open a simulated reply to check what gets restored.

**Key Characteristics:**

- Navy text and a single strong blue accent on white.
- Bracketed tokens link the illustration to the demo.
- Numbered steps and expandable questions keep guidance easy to scan.

## Colors

Blue leads the eye from the second headline line to the demo action and its highlighted results.

### Primary

- **Blue** carries emphasis, actions and outline icons. **Token** adds contrast against **Token wash** inside a sentence.

### Neutral

- **Ink** anchors headings, message text and the header download. **Muted** carries explanations.
- **Paper** separates the page and editor from **Wash** bands. **Rule** divides panes and questions.

## Typography

Plus Jakarta Sans loads locally as Jakarta with Arial and sans-serif fallbacks. Display and headline use the tightest tracking. Step titles relax the spacing, while body text leaves room between lines. Message text has extra leading for inline highlights. Use the smaller label style for controls and counts.

**The Token Rule.** Keep replacement strings in monospace with their brackets and numeric suffix intact wherever they appear.

## Layout

Center the page at 86% width, capped at 1216px. The intro gives 55% to copy. The demo caps at 1080px with equal panes. Guidance pairs a 40% introduction with a 53% detail column.

At 1100px widen the wrapper to 90%. At 920px tighten controls and reduce section padding to 72px. At 760px use an 89% wrapper, center the intro, move the illustration below the actions, and stack original, masked and restored messages in reading order. Keep guidance left aligned. At 390px compact controls and at 345px stack the main actions.

## Elevation & Depth

A fading 21px dot grid sits behind the illustration. Only its labels enter, rising 9px over 650ms in sequence. Respect reduced motion by disabling animation, transitions and smooth scrolling.

**Shadow Vocabulary** uses a diffuse shadow beneath the comparison panel (`0 10px 34px -14px #20408021`) and a short shadow beneath the primary action (`0 3px 7px #1856ee26`). Keep numbered steps and questions flat.

## Shapes

Round the shared comparison panel most generously. Clip the two panes to its edge and divide them with a single 1px line. Use compact rounded rectangles for actions and marks, circles for step numbers and rounded strokes for icons.

## Components

- **Navigation** pairs the shield wordmark with section links and a dark download. Links turn blue on hover. The mobile menu moves focus to its first link and returns focus on Escape.
- **Actions** pair a blue demo link with a white outlined guide. Both lift 2px on hover and depress 1px on press. Keyboard focus uses a 3px blue outline offset by 5px.
- **Token chips** pair an outline icon with a white-backed label. Keep all three around the shield and outside the copy.
- **Comparison panel** puts the selected example and local processing notice above both messages. Only selected samples use a blue fill tint. The editor has a 2px focus outline. Disable copying when blank and mute the reply control when no patterns match. Edits collapse the reply.
- **Installation and FAQ** use numbered steps, a copyable shortcode and native disclosures. Rotate the plus icon 45 degrees when open.

## Do's and Don'ts

### Do:

- **Do** keep input and output typography matched and wrap long values.
- **Do** show the local processing notice and use fictional examples.

### Don't:

- **Don't** highlight text that merely resembles a generated replacement.
- **Don't** loop the token animation or animate the card stack.
