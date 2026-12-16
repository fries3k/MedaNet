# MedaNet | Clean up the homepage and shared navigation

Implement this revision in our existing React project. Inspect the project instructions, Git status, existing CSS, routes and assets first. Preserve teammates’ edits. This brief takes precedence over older art direction. Work on homepage presentation, shared type and sticky navigation. Leave other features, account logic and storage alone.

## Open these first

- 01-type-reference.webp — follow the geometric sans-serif lettering and weight. Keep MedaNet green.
- 02-hero.webp — our new portrait hero image. Copy this exact image into the project’s normal assets folder and import it locally.
- 03-current-steps.webp — the section to improve. Keep the useful three steps, change their presentation.
- MedaNet-Preview.html — open locally for a proposed visual direction for the top of the page. It is a partial visual sample. Use existing React components, logo, routes, button actions and all current homepage sections. Ignore the preview’s placeholder mark, sample navigation behavior, embedded data and preview dialog. Only the hero photo is a production image. The project must work after this reference folder is removed.

## Visual decisions

Use Poppins 700 for headings and DM Sans 400/700 for text, links and buttons. These are approximate visual matches. Load through the project’s existing font setup with system sans-serif fallbacks. Remove old serif overrides from web headings and step numbers. Preserve the logo artwork. Use sentence case and avoid tight tracking that causes letters to touch. Aim for 48–60px hero text on large screens, 32–38px on mobile and 16–18px body copy.

Center the header contents and main sections on the same horizontal grid (about 1180px maximum, 4–5% side gutters). Choose white as the page background, deep green #103F38 for headings, muted dark green #385953 for body and pale mint #EBF6F4 for the hero. Keep coral for small accents and blush for the contribution section. Give large panels 20–22px outer corners, 14–16px on phones. Use fine #D5E4DF borders on white surfaces. Skip raised shadows. Keep clear space between sections. Maintain the warm medical and community identity through the photo and color.

1. Sticky navigation. Put the existing header at the top of the page with position sticky, top 0, opaque white background, a subtle bottom border and suitable stacking order. Keep it visible throughout the page, including mobile. Check ancestor overflow and ensure the header is outside any short hero wrapper. Menus must open above panels and remain usable by keyboard. Set scroll-padding-top or scroll-margin-top for anchored sections so headings stay visible under the header.
2. Hero. Build one rounded, clipped split panel. On desktop use about 56% copy and 44% photograph. Put the text directly on solid mint and give the photo a clean vertical edge. No fade, tint, text overlay, artificial blur or inset border around the photograph. Use an img with object-fit cover and start at object-position 50% 70%. The two people are low in the original. Preserve heads, wheels and sunlight, especially on phones. Adjust position or aspect ratio after inspecting. On narrow screens stack the copy above the photo. Let the copy grow naturally. Keep both existing buttons and destinations. Suggested H1 “Borrow medical equipment close to home” and short supporting text from the preview. Use a compact partner-directory strip below.
3. How borrowing works. One white panel enclosing the heading and ordered list. Use fine vertical dividers between three aligned columns. Move from the old circles and trailing lines to 01, 02, 03 above the headings with a short coral rule. Keep Find equipment, Request dates, Collect and return. Use a single vertical list with thin horizontal separators on phones. Reuse the existing borrowing guide route if present.
4. Give the remaining sections consistent alignment and outer corners. Keep the expanded contribution content, existing imagery and permanent vs temporary distinction. Frame the static map inside the same gutters, preserve its overlay link to the catalog and any attribution. Keep Mission light with ample whitespace. Align the partner invitation with the other panels. Keep the footer full width. Avoid wrapping individual paragraphs, buttons and steps in extra cards.
5. Use existing file organization, basic React and CSS. Keep styles reusable and explainable. Avoid new UI libraries. Retain existing navigation, content, footer and contact routes. Do not commit, push or deploy.

## Check the result

Run available build and lint scripts. Preview at 390, 768, 990 and 1440px. Verify font loading, focus, menu visibility, anchor offset, scrolling to the footer, both people in frame, no horizontal overflow and no broken links or assets. Correct issues and report checks, changed files and the local preview URL. Mention anything you could not verify.
