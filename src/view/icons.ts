// The Journal's few icons, flat strokes in the text's own colour (`currentColor`), drawn here so the view loads nothing
// and owes no one a licence. Each is a 24-unit square; the CSS sizes it to the text it sits in (`.icon`). An icon is
// always beside words or inside a button that carries an `aria-label`, so the drawing itself is hidden from readers.
const SVG = 'http://www.w3.org/2000/svg';

/** Each icon's strokes: path data, or a rectangle as `rect:x,y,w,h,r`. */
const ICONS = {
	plus: ['M12 5v14', 'M5 12h14'],
	link: ['M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.5 1.5', 'M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.5-1.5'],
	todo: ['rect:4,4,16,16,3', 'M8.5 12.5l2.5 2.5 4.5-5'],
	send: ['M20.5 3.5L3.5 10.5l7 2.5 2.5 7 7.5-16.5z', 'M10.5 13l4.5-4.5'],
	// Six dots, two columns of three: a stroke of no length with round ends is a dot.
	grip: ['M9 6h.01', 'M15 6h.01', 'M9 12h.01', 'M15 12h.01', 'M9 18h.01', 'M15 18h.01'],
	chevron: ['M9.5 6l6 6-6 6'],
	// Two arrows, one each way: the view toggle's swap between Journal and Day.
	swap: ['M8 3L4 7l4 4', 'M4 7h16', 'M16 21l4-4-4-4', 'M20 17H4'],
	// A page with its corner turned and an arrow down: a document saved.
	pdf: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', 'M14 3v5h5', 'M12 11v6', 'M9 14l3 3 3-3'],
	trash: ['M4 7h16', 'M9 7V4.5h6V7', 'M6 7l1 13h10l1-13', 'M10 11v5.5', 'M14 11v5.5'],
	// A cog: eight square teeth round a wheel (its outline, from a rim of 6.4 units to tips at 9.4), and its hub.
	cog: [
		'M10.61 5.75L10.77 2.68L13.23 2.68L13.39 5.75A6.4 6.4 0 0 1 15.44 6.6L17.72 4.54L19.46 6.28L17.4 8.56A6.4 6.4 0 0 1 18.25 10.61L21.32 10.77L21.32 13.23L18.25 13.39A6.4 6.4 0 0 1 17.4 15.44L19.46 17.72L17.72 19.46L15.44 17.4A6.4 6.4 0 0 1 13.39 18.25L13.23 21.32L10.77 21.32L10.61 18.25A6.4 6.4 0 0 1 8.56 17.4L6.28 19.46L4.54 17.72L6.6 15.44A6.4 6.4 0 0 1 5.75 13.39L2.68 13.23L2.68 10.77L5.75 10.61A6.4 6.4 0 0 1 6.6 8.56L4.54 6.28L6.28 4.54L8.56 6.6A6.4 6.4 0 0 1 10.61 5.75z',
		'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
	],
} as const;

export type IconName = keyof typeof ICONS;

/** An icon drawn by paths alone, as one string of path data: how the app's header takes a plugin's own icon, which it
 *  strokes itself on the same 24-unit box. */
export type PathIcon = { [K in IconName]: (typeof ICONS)[K] extends readonly `M${string}`[] ? K : never }[IconName];
export const iconPath = (name: PathIcon): string => ICONS[name].join('');

export function icon(name: IconName): SVGSVGElement {
	const svg = document.createElementNS(SVG, 'svg');
	for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(k, v);
	for (const stroke of ICONS[name]) {
		if (stroke.startsWith('rect:')) {
			const [x, y, width, height, rx] = stroke.slice(5).split(',');
			const rect = document.createElementNS(SVG, 'rect');
			for (const [k, v] of Object.entries({ x: x!, y: y!, width: width!, height: height!, rx: rx! })) rect.setAttribute(k, v);
			svg.append(rect);
		} else {
			const path = document.createElementNS(SVG, 'path');
			path.setAttribute('d', stroke);
			svg.append(path);
		}
	}
	return svg;
}
