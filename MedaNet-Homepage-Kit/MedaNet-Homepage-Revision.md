# MedaNet homepage revision

Implement this revision in our existing React project. Read the project instructions and inspect the current components, routes, styles, assets and Git changes first. Open all 12 images in the references folder beside this file. The captions below identify exactly what to take from each one. If this file is used alone, the numbered captions follow the original upload order.

This revision supersedes the earlier homepage design brief. Work only on Home, the shared footer, a dedicated Contact Us page and the minimal routing or navigation changes they need. Preserve existing work, the current logo, header behavior, hero photograph and both hero actions. Keep the existing green, cream and coral identity. Leave account features, the partner dashboard, the catalog, data storage and teammates’ other pages for their separate tasks. Use the project's current React and CSS conventions. Keep components simple enough to explain in a web development class.

## Design diagnosis and direction

The repeated soft fades, hand-drawn connectors, painted illustrations, centered text and consecutive pastel half-image sections make the homepage feel like a template. Aim for a practical local equipment library with a human voice. Keep the warmth in the photography and colors. Bring structure through aligned edges, clear photo crops, strong typographic hierarchy and deliberate spacing.

Reuse the site’s typefaces. Reserve the serif for the hero and main section headings, use the existing sans serif for step titles, navigation, body and controls. Use the existing content width or about 1120px, align headings to a common left gutter, and vary section widths inside that grid. Use roughly 64–88px between major sections on desktop and 36–48px on mobile. Keep corners subtle, shadows minimal and whitespace visible. Avoid generic icon tiles, gradients between sections, scattered badges and decorative squiggles. Do not import other sites’ branding, statistics, photos or copy. Screenshots are references only.

## Build in this order

### 1. Hero
![01 Current MedaNet hero](references/01-current-hero.webp)

Keep the two people visible and keep the existing Borrow equipment and Offer equipment actions, styling and destinations. Remove the coral underline and its decoration. Reduce the heavy wash across the middle of the photograph while keeping the left text legible. On narrow screens, use a separate crop above the text if necessary. Use one H1 with natural line breaks.

- Heading — “Borrow medical equipment close to home”
- Body — “Find a wheelchair, walker or other equipment for a short-term loan through a local organization in Bosnia and Herzegovina.”

### 2. A useful pause after the hero
Add one shallow, left-aligned strip between the photo and the steps. Use a fine rule, quiet background and a single sentence with a right-aligned link. Suggested copy — “Local partners check the equipment and arrange pickup and returns.” Link “Find a lending partner” to the existing public partner directory. Stack on small screens. Avoid counters, invented endorsements and another row of illustrated boxes.

### 3. How borrowing works
![02 Current illustrated steps](references/02-current-steps.webp)
![03 Reference for number placement and alignment](references/03-inspiration-numbering.webp)
![04 Reference for photographic steps](references/04-inspiration-photos.webp)

Replace the three watercolor icons and dotted path. Combine 03’s clear alignment with 04’s photographic sequence. Use a left-aligned heading, then three aligned landscape photo frames with a small, high-contrast number overlapping the upper-left edge of each image. Use straight crops, a restrained radius and no enclosing card around the text. Keep the numbers out of the titles. Use an ordered list, left-align the captions and stack the steps on mobile.

1. **Find equipment** — “Choose your city and see which items are available.” Image idea — a person browsing the catalog.
2. **Request dates** — “Choose your pickup and return dates. The partner will confirm your request.” Image idea — someone planning dates on a phone.
3. **Collect and return** — “Pick up the equipment and return it to the same partner.” Image idea — a handover at a local organization.

### 4. Offer equipment
![06 Current mission and contribution blocks](references/06-current-mission-offer.webp)
![07 Reference for spacing and different image sizes](references/07-inspiration-spacing.webp)
![08 Reference for an inset split feature](references/08-inspiration-split.webp)

Separate the two sections in 06. Put the contribution feature here and the mission after the map. Use one inset feature with generous white space around it, an edge-to-edge rectangular photo of actual equipment on the left and a muted blush text area on the right. Use image 08 for the clean join between the photo and copy. Avoid feathered edges. Keep this as the only large split panel on the page.

- Heading — “Have equipment you could share?”
- “Donate it” — “Give an item permanently to a local lending partner.”
- “Lend it temporarily” — “Keep ownership and agree on a date to get it back.”
- Add one clear “Offer equipment” action to the existing offer route. Keep the two options as readable text, with no extra cards or forms.

### 5. Static location banner
![05 Current location banner](references/05-current-map.webp)

Preserve the full-width format, “What’s available near you?”, pin icon and Search by location link to the same public catalog as Borrow equipment. Inspect the original map file and its source or attribution. Report whether the location can be verified. If unknown, keep the existing asset as a temporary visual and identify it clearly in the handoff. Prefer a properly licensed, verifiable Sarajevo street map if one is available. Preserve required attribution. Use sharper street lines, a slightly stronger river and less white haze. Localize the fade behind the text so the map edges stay crisp. Keep the background static. No location permissions, map SDK, city search field or login gate.

### 6. Our mission
Use a quieter, narrower editorial section low on the page. Set a short headline in one column and the explanation with an About MedaNet link in the other. Use generous ivory space and a thin rule. Skip the second oversized illustration. On mobile place the headline first. Take the breathing room from 07.

- Heading — “Why MedaNet exists”
- Copy — “A family may need a walker for just a few weeks. Another may have one sitting unused. MedaNet helps local organizations bring that equipment back into use by checking it, arranging loans and taking care of returns.”

### 7. Partner invitation
![09 Current invitation](references/09-current-partner.webp)

Give organizations a clear reason to click. Use a distinct inset section separated from both Mission and the footer. Pair the invitation with a compact list of partner responsibilities separated by fine rules. A narrow green accent or small photo can anchor this section. Avoid duplicating the contribution feature.

- Heading — “Join our lending network”
- Copy — “Does your organization lend equipment or have space to start? Help people in your area find what they need.”
- Responsibilities — “Review donated and loaned items”, “Manage requests and availability”, “Coordinate pickup and returns”.
- Link “How to become a partner” to the existing About enrollment section. Verify the link reaches the correct section.
- Defer community reviews and testimonials.

### 8. Shared footer and Contact Us
![10 Current MedaNet footer](references/10-current-footer.webp)
![11 Reference for the bottom utility row](references/11-inspiration-footer-base.webp)
![12 Reference for grouped links](references/12-inspiration-footer-links.webp)

Retain the forest green and wordmark. Remove the description below the logo. Use the grouping from 12 and a thin divider plus compact bottom row from 11. Repeat useful links even if they also appear in the header. Reuse existing destinations.

- Explore — Borrow equipment, Offer equipment, Community.
- Help — FAQ, Borrowing guide, Partner directory, Contact us.
- About — About MedaNet, Become a lending partner.
- Bottom row — © current year MedaNet, Loan terms, Privacy. Use the existing terms and privacy destinations. Keep required asset credits. Only show “Follow us” for configured social URLs. Skip fabricated company registration details, dead links and newsletter signup.

Create a dedicated /contact page or reuse the project's equivalent. Update any existing general contact links to reach it. Use the shared header and footer. Include a Contact us heading and two useful paths. For a specific pickup, return or offer, direct visitors to the partner directory. For general MedaNet questions, link to FAQs and show the project contact email if supplied. If unavailable, report the missing address in your handoff. Do not invent an inbox, simulate a sent message or build a backend.

## Assets and verification

Use relevant licensed assets already in the project or provided by the team. If a final photo is missing, keep the layout polished with an intentional text-first fallback and a simple way to add the photo later. Report exactly which photos are still needed, suggested aspect ratios and where to put them. Do not publish the reference screenshots as website content.

Run the available build and lint checks. Preview at approximately 390px, 990px (our screenshots) and 1440px if browser tools are available. Verify text contrast, photo crops, number visibility, menu behavior, wrapping, mobile order, keyboard focus and all changed links. Ensure the map and hero share a catalog destination. Check /contact directly and through the footer. Fix regressions. Report what changed, what was verified, missing assets and the local preview URL. Leave Git commits, pushes and merges to us.
